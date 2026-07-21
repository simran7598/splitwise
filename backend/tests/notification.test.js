const request = require('supertest');
const app = require('../app');
const { User } = require('../models/User');
const { Group } = require('../models/Group');

const registerAndLogin = async () => {
  const payload = {
    name: 'Test User',
    email: `user${Date.now()}${Math.random()}@example.com`,
    password: 'StrongPass1',
  };
  await request(app).post('/api/v1/auth/register').send(payload);
  const user = await User.findOne({ email: payload.email });
  user.isEmailVerified = true;
  await user.save({ validateBeforeSave: false });

  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: payload.email, password: payload.password });

  return { user, token: loginRes.body.data.accessToken };
};

const createGroupWithTwoMembers = async () => {
  const admin = await registerAndLogin();
  const member = await registerAndLogin();

  const createRes = await request(app)
    .post('/api/v1/groups')
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ name: 'Notification Test Group' });
  const groupId = createRes.body.data.group._id;

  await request(app)
    .patch(`/api/v1/groups/${groupId}`)
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ settings: { requireApprovalToJoin: false } });

  const group = await Group.findById(groupId);
  await request(app).post(`/api/v1/groups/join/${group.inviteCode}`).set('Authorization', `Bearer ${member.token}`);

  return { admin, member, groupId };
};

describe('Notifications Module', () => {
  describe('Expense-triggered notifications', () => {
    it('notifies the other participant when an expense is added', async () => {
      const { admin, member, groupId } = await createGroupWithTwoMembers();

      await request(app)
        .post(`/api/v1/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Dinner',
          amount: 40,
          splitType: 'equal',
          payers: [{ user: admin.user._id, amount: 40 }],
          participants: [{ user: admin.user._id }, { user: member.user._id }],
        });

      const notifRes = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${member.token}`);

      expect(notifRes.status).toBe(200);
      expect(notifRes.body.data.items.some((n) => n.type === 'expense_added')).toBe(true);
      expect(notifRes.body.data.unreadCount).toBeGreaterThanOrEqual(1);
    });

    it('does not notify the expense creator about their own expense', async () => {
      const { admin, member, groupId } = await createGroupWithTwoMembers();

      await request(app)
        .post(`/api/v1/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Snacks',
          amount: 10,
          splitType: 'equal',
          payers: [{ user: admin.user._id, amount: 10 }],
          participants: [{ user: admin.user._id }, { user: member.user._id }],
        });

      const notifRes = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${admin.token}`);

      expect(notifRes.body.data.items.some((n) => n.type === 'expense_added')).toBe(false);
    });
  });

  describe('Settlement-triggered notifications', () => {
    it('notifies the payee when a settlement is recorded', async () => {
      const { admin, member, groupId } = await createGroupWithTwoMembers();

      await request(app)
        .post(`/api/v1/groups/${groupId}/debts/settlements`)
        .set('Authorization', `Bearer ${member.token}`)
        .send({ payer: member.user._id, payee: admin.user._id, amount: 15 });

      const notifRes = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${admin.token}`);

      expect(notifRes.body.data.items.some((n) => n.type === 'payment_completed')).toBe(true);
    });
  });

  describe('PATCH /api/v1/notifications/:notificationId/read', () => {
    it('marks a single notification as read', async () => {
      const { admin, member, groupId } = await createGroupWithTwoMembers();

      await request(app)
        .post(`/api/v1/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Coffee',
          amount: 8,
          splitType: 'equal',
          payers: [{ user: admin.user._id, amount: 8 }],
          participants: [{ user: admin.user._id }, { user: member.user._id }],
        });

      const listRes = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${member.token}`);
      const notificationId = listRes.body.data.items[0]._id;

      const readRes = await request(app)
        .patch(`/api/v1/notifications/${notificationId}/read`)
        .set('Authorization', `Bearer ${member.token}`);

      expect(readRes.status).toBe(200);
      expect(readRes.body.data.notification.isRead).toBe(true);
    });

    it("rejects marking another user's notification as read", async () => {
      const { admin, member, groupId } = await createGroupWithTwoMembers();

      await request(app)
        .post(`/api/v1/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Taxi',
          amount: 12,
          splitType: 'equal',
          payers: [{ user: admin.user._id, amount: 12 }],
          participants: [{ user: admin.user._id }, { user: member.user._id }],
        });

      const listRes = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${member.token}`);
      const notificationId = listRes.body.data.items[0]._id;

      const readRes = await request(app)
        .patch(`/api/v1/notifications/${notificationId}/read`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(readRes.status).toBe(404);
    });
  });

  describe('PATCH /api/v1/notifications/read-all', () => {
    it('marks all unread notifications as read', async () => {
      const { admin, member, groupId } = await createGroupWithTwoMembers();

      for (const desc of ['A', 'B', 'C']) {
        await request(app)
          .post(`/api/v1/groups/${groupId}/expenses`)
          .set('Authorization', `Bearer ${admin.token}`)
          .send({
            description: desc,
            amount: 5,
            splitType: 'equal',
            payers: [{ user: admin.user._id, amount: 5 }],
            participants: [{ user: admin.user._id }, { user: member.user._id }],
          });
      }

      const markRes = await request(app)
        .patch('/api/v1/notifications/read-all')
        .set('Authorization', `Bearer ${member.token}`);

      expect(markRes.status).toBe(200);
      expect(markRes.body.data.markedRead).toBeGreaterThanOrEqual(3);

      const listRes = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${member.token}`);
      expect(listRes.body.data.unreadCount).toBe(0);
    });
  });

  describe('Device registration', () => {
    it('registers and unregisters a device token idempotently', async () => {
      const admin = await registerAndLogin();

      const registerRes = await request(app)
        .post('/api/v1/notifications/devices')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ token: 'fcm-token-abc123' });
      expect(registerRes.status).toBe(200);

      const registerAgainRes = await request(app)
        .post('/api/v1/notifications/devices')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ token: 'fcm-token-abc123' });
      expect(registerAgainRes.status).toBe(200);

      const user = await User.findById(admin.user._id);
      expect(user.deviceTokens.filter((t) => t === 'fcm-token-abc123')).toHaveLength(1);

      const unregisterRes = await request(app)
        .delete('/api/v1/notifications/devices')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ token: 'fcm-token-abc123' });
      expect(unregisterRes.status).toBe(200);

      const userAfter = await User.findById(admin.user._id);
      expect(userAfter.deviceTokens).not.toContain('fcm-token-abc123');
    });
  });

  describe('PATCH /api/v1/notifications/preferences', () => {
    it('updates email/push preferences', async () => {
      const admin = await registerAndLogin();

      const res = await request(app)
        .patch('/api/v1/notifications/preferences')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ push: false });

      expect(res.status).toBe(200);
      expect(res.body.data.preferences.push).toBe(false);
      expect(res.body.data.preferences.email).toBe(true);
    });
  });

  describe('DELETE /api/v1/notifications/:notificationId', () => {
    it('deletes a notification', async () => {
      const { admin, member, groupId } = await createGroupWithTwoMembers();

      await request(app)
        .post(`/api/v1/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Popcorn',
          amount: 6,
          splitType: 'equal',
          payers: [{ user: admin.user._id, amount: 6 }],
          participants: [{ user: admin.user._id }, { user: member.user._id }],
        });

      const listRes = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${member.token}`);
      const notificationId = listRes.body.data.items[0]._id;

      const deleteRes = await request(app)
        .delete(`/api/v1/notifications/${notificationId}`)
        .set('Authorization', `Bearer ${member.token}`);
      expect(deleteRes.status).toBe(200);

      const listAfter = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${member.token}`);
      expect(listAfter.body.data.items.find((n) => n._id === notificationId)).toBeUndefined();
    });
  });
});
