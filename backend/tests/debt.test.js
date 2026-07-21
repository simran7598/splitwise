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

const createGroupWithMembers = async (count) => {
  const admin = await registerAndLogin();
  const createRes = await request(app)
    .post('/api/v1/groups')
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ name: 'Debt Test Group' });
  const groupId = createRes.body.data.group._id;

  await request(app)
    .patch(`/api/v1/groups/${groupId}`)
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ settings: { requireApprovalToJoin: false } });

  const members = [admin];
  for (let i = 1; i < count; i++) {
    const m = await registerAndLogin();
    const group = await Group.findById(groupId);
    await request(app).post(`/api/v1/groups/join/${group.inviteCode}`).set('Authorization', `Bearer ${m.token}`);
    members.push(m);
  }

  return { groupId, members, admin };
};

describe('Debt Simplification Module', () => {
  describe('GET /api/v1/groups/:groupId/debts/simplified', () => {
    it('returns no transactions for a group with no expenses', async () => {
      const { groupId, admin } = await createGroupWithMembers(2);
      const res = await request(app)
        .get(`/api/v1/groups/${groupId}/debts/simplified`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.transactions).toEqual([]);
    });

    it('simplifies a 3-person scenario into the minimum number of transactions', async () => {
      const { groupId, members, admin } = await createGroupWithMembers(3);
      const [a, b, c] = members;

      // a pays 90 for something split equally among all 3 (each owes 30)
      await request(app)
        .post(`/api/v1/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Big dinner',
          amount: 90,
          splitType: 'equal',
          payers: [{ user: a.user._id, amount: 90 }],
          participants: [{ user: a.user._id }, { user: b.user._id }, { user: c.user._id }],
        });

      const res = await request(app)
        .get(`/api/v1/groups/${groupId}/debts/simplified`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(res.status).toBe(200);
      const { transactions } = res.body.data;
      // b and c each owe a 30 -> exactly 2 transactions, both directed at a
      expect(transactions).toHaveLength(2);
      expect(transactions.every((t) => t.to === a.user._id.toString())).toBe(true);
      const total = transactions.reduce((sum, t) => sum + t.amount, 0);
      expect(total).toBe(60);
    });
  });

  describe('POST /api/v1/groups/:groupId/debts/settlements', () => {
    it('records a settlement and reduces the simplified debt afterward', async () => {
      const { groupId, members, admin } = await createGroupWithMembers(2);
      const [a, b] = members;

      await request(app)
        .post(`/api/v1/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Hotel',
          amount: 100,
          splitType: 'equal',
          payers: [{ user: a.user._id, amount: 100 }],
          participants: [{ user: a.user._id }, { user: b.user._id }],
        });

      // b owes a 50. b pays a 20 in cash.
      const settleRes = await request(app)
        .post(`/api/v1/groups/${groupId}/debts/settlements`)
        .set('Authorization', `Bearer ${b.token}`)
        .send({ payer: b.user._id, payee: a.user._id, amount: 20, method: 'cash' });

      expect(settleRes.status).toBe(201);

      const debtsRes = await request(app)
        .get(`/api/v1/groups/${groupId}/debts/simplified`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(debtsRes.body.data.transactions).toHaveLength(1);
      expect(debtsRes.body.data.transactions[0].amount).toBe(30); // 50 - 20 remaining
    });

    it('fully settles a debt after paying the exact remaining amount', async () => {
      const { groupId, members, admin } = await createGroupWithMembers(2);
      const [a, b] = members;

      await request(app)
        .post(`/api/v1/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Groceries',
          amount: 40,
          splitType: 'equal',
          payers: [{ user: a.user._id, amount: 40 }],
          participants: [{ user: a.user._id }, { user: b.user._id }],
        });

      await request(app)
        .post(`/api/v1/groups/${groupId}/debts/settlements`)
        .set('Authorization', `Bearer ${b.token}`)
        .send({ payer: b.user._id, payee: a.user._id, amount: 20, method: 'cash' });

      const debtsRes = await request(app)
        .get(`/api/v1/groups/${groupId}/debts/simplified`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(debtsRes.body.data.transactions).toEqual([]);
    });

    it('rejects a settlement recorded by someone who is not the payer or an admin', async () => {
      const { groupId, members } = await createGroupWithMembers(3);
      const [a, b, c] = members;

      const res = await request(app)
        .post(`/api/v1/groups/${groupId}/debts/settlements`)
        .set('Authorization', `Bearer ${c.token}`) // c is neither payer nor admin
        .send({ payer: b.user._id, payee: a.user._id, amount: 10 });

      expect(res.status).toBe(403);
    });

    it('rejects a settlement where payer equals payee', async () => {
      const { groupId, admin } = await createGroupWithMembers(2);

      const res = await request(app)
        .post(`/api/v1/groups/${groupId}/debts/settlements`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ payer: admin.user._id, payee: admin.user._id, amount: 10 });

      expect(res.status).toBe(400);
    });

    it('lists settlement history for the group', async () => {
      const { groupId, members, admin } = await createGroupWithMembers(2);
      const [a, b] = members;

      await request(app)
        .post(`/api/v1/groups/${groupId}/debts/settlements`)
        .set('Authorization', `Bearer ${b.token}`)
        .send({ payer: b.user._id, payee: a.user._id, amount: 15, method: 'upi', note: 'Paid via GPay' });

      const res = await request(app)
        .get(`/api/v1/groups/${groupId}/debts/settlements`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.settlements).toHaveLength(1);
      expect(res.body.data.settlements[0].method).toBe('upi');
    });
  });
});
