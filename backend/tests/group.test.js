const request = require('supertest');
const app = require('../app');
const { User } = require('../models/User');
const { Group } = require('../models/Group');

const registerAndLogin = async (overrides = {}) => {
  const payload = {
    name: 'Test User',
    email: `user${Date.now()}${Math.random()}@example.com`,
    password: 'StrongPass1',
    ...overrides,
  };
  await request(app).post('/api/v1/auth/register').send(payload);
  const user = await User.findOne({ email: payload.email });
  user.isEmailVerified = true;
  await user.save({ validateBeforeSave: false });

  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: payload.email, password: payload.password });

  return { user, token: loginRes.body.data.accessToken, email: payload.email };
};

describe('Group Module', () => {
  describe('POST /api/v1/groups', () => {
    it('creates a group with the creator as admin', async () => {
      const { token, user } = await registerAndLogin();

      const res = await request(app)
        .post('/api/v1/groups')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Goa Trip', description: 'Beach trip expenses', category: 'trip' });

      expect(res.status).toBe(201);
      expect(res.body.data.group.name).toBe('Goa Trip');
      expect(res.body.data.group.members).toHaveLength(1);
      expect(res.body.data.group.members[0].role).toBe('admin');
      expect(res.body.data.group.inviteCode).toBeDefined();
    });

    it('rejects group creation without a name', async () => {
      const { token } = await registerAndLogin();
      const res = await request(app)
        .post('/api/v1/groups')
        .set('Authorization', `Bearer ${token}`)
        .send({ description: 'No name here' });
      expect(res.status).toBe(400);
    });

    it('rejects unauthenticated group creation', async () => {
      const res = await request(app).post('/api/v1/groups').send({ name: 'No Auth Group' });
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/v1/groups', () => {
    it('lists only groups the user belongs to', async () => {
      const { token } = await registerAndLogin();
      await request(app).post('/api/v1/groups').set('Authorization', `Bearer ${token}`).send({ name: 'Group A' });
      await request(app).post('/api/v1/groups').set('Authorization', `Bearer ${token}`).send({ name: 'Group B' });

      const { token: otherToken } = await registerAndLogin();
      await request(app).post('/api/v1/groups').set('Authorization', `Bearer ${otherToken}`).send({ name: 'Group C' });

      const res = await request(app).get('/api/v1/groups').set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.data.groups).toHaveLength(2);
    });
  });

  describe('Membership & permissions', () => {
    const createGroupAndInviteFlow = async () => {
      const admin = await registerAndLogin();
      const invitee = await registerAndLogin();

      const createRes = await request(app)
        .post('/api/v1/groups')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ name: 'Flatmates' });
      const groupId = createRes.body.data.group._id;

      return { admin, invitee, groupId };
    };

    it('only an admin can update the group', async () => {
      const { admin, invitee, groupId } = await createGroupAndInviteFlow();

      // invitee is not a member yet, so update should be forbidden either way
      const res = await request(app)
        .patch(`/api/v1/groups/${groupId}`)
        .set('Authorization', `Bearer ${invitee.token}`)
        .send({ name: 'Renamed' });
      expect(res.status).toBe(403);

      const adminRes = await request(app)
        .patch(`/api/v1/groups/${groupId}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ name: 'Renamed Flat' });
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.data.group.name).toBe('Renamed Flat');
    });

    it('allows joining via invite link when approval is not required', async () => {
      const { admin, invitee, groupId } = await createGroupAndInviteFlow();

      await request(app)
        .patch(`/api/v1/groups/${groupId}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ settings: { requireApprovalToJoin: false } });

      const group = await Group.findById(groupId);
      const inviteCode = group.inviteCode;

      const joinRes = await request(app)
        .post(`/api/v1/groups/join/${inviteCode}`)
        .set('Authorization', `Bearer ${invitee.token}`);

      expect(joinRes.status).toBe(200);
      expect(joinRes.body.data.group.members).toHaveLength(2);
    });

    it('creates a pending join request when approval is required, and admin can approve it', async () => {
      const { admin, invitee, groupId } = await createGroupAndInviteFlow();
      const group = await Group.findById(groupId);
      const inviteCode = group.inviteCode; // default requireApprovalToJoin = true

      const joinRes = await request(app)
        .post(`/api/v1/groups/join/${inviteCode}`)
        .set('Authorization', `Bearer ${invitee.token}`);
      expect(joinRes.status).toBe(200);
      expect(joinRes.body.message).toMatch(/waiting for admin approval/i);

      const listRes = await request(app)
        .get(`/api/v1/groups/${groupId}/join-requests`)
        .set('Authorization', `Bearer ${admin.token}`);
      expect(listRes.body.data.requests).toHaveLength(1);

      const requestId = listRes.body.data.requests[0]._id;
      const approveRes = await request(app)
        .post(`/api/v1/groups/${groupId}/join-requests/${requestId}/approve`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(approveRes.status).toBe(200);
      expect(approveRes.body.data.group.members).toHaveLength(2);
    });

    it('prevents the sole admin from leaving without transferring ownership', async () => {
      const { admin, invitee, groupId } = await createGroupAndInviteFlow();

      await request(app)
        .patch(`/api/v1/groups/${groupId}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ settings: { requireApprovalToJoin: false } });
      const group = await Group.findById(groupId);
      await request(app).post(`/api/v1/groups/join/${group.inviteCode}`).set('Authorization', `Bearer ${invitee.token}`);

      const leaveRes = await request(app)
        .post(`/api/v1/groups/${groupId}/leave`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(leaveRes.status).toBe(400);
    });

    it('allows an admin to promote a member and then transfer ownership', async () => {
      const { admin, invitee, groupId } = await createGroupAndInviteFlow();

      await request(app)
        .patch(`/api/v1/groups/${groupId}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ settings: { requireApprovalToJoin: false } });
      await request(app).post(`/api/v1/groups/join/${(await Group.findById(groupId)).inviteCode}`).set('Authorization', `Bearer ${invitee.token}`);

      const transferRes = await request(app)
        .post(`/api/v1/groups/${groupId}/transfer-ownership/${invitee.user._id}`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(transferRes.status).toBe(200);
      const newAdminMember = transferRes.body.data.group.members.find(
        (m) => m.user._id === invitee.user._id.toString() || m.user === invitee.user._id.toString()
      );
      expect(newAdminMember.role).toBe('admin');
    });
  });

  describe('Email invitations', () => {
    it('sends an invite and lets the invited user accept it', async () => {
      const admin = await registerAndLogin();
      const invitee = await registerAndLogin();

      const createRes = await request(app)
        .post('/api/v1/groups')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ name: 'Roommates' });
      const groupId = createRes.body.data.group._id;

      const inviteRes = await request(app)
        .post(`/api/v1/groups/${groupId}/invite`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ email: invitee.email });
      expect(inviteRes.status).toBe(201);

      const pendingRes = await request(app)
        .get('/api/v1/groups/invites/pending')
        .set('Authorization', `Bearer ${invitee.token}`);
      expect(pendingRes.body.data.invitations).toHaveLength(1);

      const invitationId = pendingRes.body.data.invitations[0]._id;
      const acceptRes = await request(app)
        .post(`/api/v1/groups/invites/${invitationId}/accept`)
        .set('Authorization', `Bearer ${invitee.token}`);

      expect(acceptRes.status).toBe(200);
      expect(acceptRes.body.data.group.members).toHaveLength(2);
    });
  });
});
