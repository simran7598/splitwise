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

const createGroupWithExpenses = async () => {
  const admin = await registerAndLogin();
  const member = await registerAndLogin();

  const createRes = await request(app)
    .post('/api/v1/groups')
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ name: 'Analytics Test Group' });
  const groupId = createRes.body.data.group._id;

  await request(app)
    .patch(`/api/v1/groups/${groupId}`)
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ settings: { requireApprovalToJoin: false } });

  const group = await Group.findById(groupId);
  await request(app).post(`/api/v1/groups/join/${group.inviteCode}`).set('Authorization', `Bearer ${member.token}`);

  await request(app)
    .post(`/api/v1/groups/${groupId}/expenses`)
    .set('Authorization', `Bearer ${admin.token}`)
    .send({
      description: 'Groceries',
      amount: 60,
      category: 'Food',
      splitType: 'equal',
      payers: [{ user: admin.user._id, amount: 60 }],
      participants: [{ user: admin.user._id }, { user: member.user._id }],
    });

  await request(app)
    .post(`/api/v1/groups/${groupId}/expenses`)
    .set('Authorization', `Bearer ${admin.token}`)
    .send({
      description: 'Rent',
      amount: 200,
      category: 'Rent',
      splitType: 'equal',
      payers: [{ user: admin.user._id, amount: 200 }],
      participants: [{ user: admin.user._id }, { user: member.user._id }],
    });

  return { admin, member, groupId };
};

describe('Analytics Module', () => {
  describe('GET /api/v1/groups/:groupId/analytics/categories', () => {
    it('returns category breakdown with highest/lowest', async () => {
      const { admin, groupId } = await createGroupWithExpenses();

      const res = await request(app)
        .get(`/api/v1/groups/${groupId}/analytics/categories`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.categories).toEqual(
        expect.arrayContaining([
          { category: 'Rent', total: 200 },
          { category: 'Food', total: 60 },
        ])
      );
      expect(res.body.data.highest.category).toBe('Rent');
      expect(res.body.data.lowest.category).toBe('Food');
    });
  });

  describe('GET /api/v1/groups/:groupId/analytics/spend-over-time', () => {
    it('returns monthly totals by default', async () => {
      const { admin, groupId } = await createGroupWithExpenses();

      const res = await request(app)
        .get(`/api/v1/groups/${groupId}/analytics/spend-over-time`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.granularity).toBe('monthly');
      expect(res.body.data.data.length).toBeGreaterThan(0);
      const total = res.body.data.data.reduce((sum, p) => sum + p.total, 0);
      expect(total).toBe(260);
    });

    it('rejects an invalid granularity', async () => {
      const { admin, groupId } = await createGroupWithExpenses();

      const res = await request(app)
        .get(`/api/v1/groups/${groupId}/analytics/spend-over-time?granularity=hourly`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/v1/groups/:groupId/analytics/dashboard', () => {
    it('returns a combined summary payload', async () => {
      const { admin, groupId } = await createGroupWithExpenses();

      const res = await request(app)
        .get(`/api/v1/groups/${groupId}/analytics/dashboard`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.totalSpend).toBe(260);
      expect(res.body.data.totalExpenseCount).toBe(2);
      expect(res.body.data.categories.length).toBe(2);
      expect(res.body.data.prediction).toBeDefined();
    });

    it('rejects a non-member from viewing analytics', async () => {
      const { groupId } = await createGroupWithExpenses();
      const outsider = await registerAndLogin();

      const res = await request(app)
        .get(`/api/v1/groups/${groupId}/analytics/dashboard`)
        .set('Authorization', `Bearer ${outsider.token}`);

      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/v1/groups/:groupId/analytics/budget-recommendations', () => {
    it('returns per-category recommendations based on history', async () => {
      const { admin, groupId } = await createGroupWithExpenses();

      const res = await request(app)
        .get(`/api/v1/groups/${groupId}/analytics/budget-recommendations`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.recommendations.length).toBe(2);
      const rent = res.body.data.recommendations.find((r) => r.category === 'Rent');
      expect(rent.recommendedBudget).toBeGreaterThan(rent.averageMonthlySpend);
    });
  });
});
