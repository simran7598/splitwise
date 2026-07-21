const request = require('supertest');
const app = require('../app');
const { User } = require('../models/User');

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

const createGroup = async (admin) => {
  const createRes = await request(app)
    .post('/api/v1/groups')
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ name: 'Wallet Test Group' });
  return createRes.body.data.group._id;
};

describe('Wallet Module', () => {
  it('creates a zero-balance wallet on first access', async () => {
    const admin = await registerAndLogin();
    const groupId = await createGroup(admin);

    const res = await request(app).get(`/api/v1/groups/${groupId}/wallet`).set('Authorization', `Bearer ${admin.token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.wallet.balance).toBe(0);
  });

  it('allows any member to manually recharge the wallet', async () => {
    const admin = await registerAndLogin();
    const groupId = await createGroup(admin);

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/wallet/recharge`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ amount: 100, note: 'Trip fund contribution' });

    expect(res.status).toBe(201);
    expect(res.body.data.wallet.balance).toBe(100);
  });

  it('accumulates balance across multiple recharges', async () => {
    const admin = await registerAndLogin();
    const groupId = await createGroup(admin);

    await request(app)
      .post(`/api/v1/groups/${groupId}/wallet/recharge`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ amount: 50 });
    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/wallet/recharge`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ amount: 30 });

    expect(res.body.data.wallet.balance).toBe(80);
  });

  it('only allows a group admin to withdraw', async () => {
    const admin = await registerAndLogin();
    const groupId = await createGroup(admin);
    const member = await registerAndLogin();

    await request(app)
      .patch(`/api/v1/groups/${groupId}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ settings: { requireApprovalToJoin: false } });
    const { Group } = require('../models/Group');
    const group = await Group.findById(groupId);
    await request(app).post(`/api/v1/groups/join/${group.inviteCode}`).set('Authorization', `Bearer ${member.token}`);

    await request(app)
      .post(`/api/v1/groups/${groupId}/wallet/recharge`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ amount: 100 });

    const memberAttempt = await request(app)
      .post(`/api/v1/groups/${groupId}/wallet/withdraw`)
      .set('Authorization', `Bearer ${member.token}`)
      .send({ amount: 20 });
    expect(memberAttempt.status).toBe(403);

    const adminAttempt = await request(app)
      .post(`/api/v1/groups/${groupId}/wallet/withdraw`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ amount: 20, note: 'Paid vendor' });
    expect(adminAttempt.status).toBe(200);
    expect(adminAttempt.body.data.wallet.balance).toBe(80);
  });

  it('rejects a withdrawal larger than the current balance', async () => {
    const admin = await registerAndLogin();
    const groupId = await createGroup(admin);

    await request(app)
      .post(`/api/v1/groups/${groupId}/wallet/recharge`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ amount: 20 });

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/wallet/withdraw`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ amount: 50 });

    expect(res.status).toBe(400);
  });

  it('lists wallet transaction history in reverse chronological order', async () => {
    const admin = await registerAndLogin();
    const groupId = await createGroup(admin);

    await request(app)
      .post(`/api/v1/groups/${groupId}/wallet/recharge`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ amount: 40, note: 'first' });
    await request(app)
      .post(`/api/v1/groups/${groupId}/wallet/withdraw`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ amount: 10, note: 'second' });

    const res = await request(app)
      .get(`/api/v1/groups/${groupId}/wallet/transactions`)
      .set('Authorization', `Bearer ${admin.token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(2);
    expect(res.body.data.items[0].note).toBe('second'); // most recent first
  });
});
