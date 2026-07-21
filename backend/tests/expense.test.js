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

const createGroupWithTwoMembers = async () => {
  const admin = await registerAndLogin();
  const member = await registerAndLogin();

  const createRes = await request(app)
    .post('/api/v1/groups')
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ name: 'Trip Group' });
  const groupId = createRes.body.data.group._id;

  await request(app)
    .patch(`/api/v1/groups/${groupId}`)
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ settings: { requireApprovalToJoin: false } });

  const { Group } = require('../models/Group');
  const group = await Group.findById(groupId);
  await request(app).post(`/api/v1/groups/join/${group.inviteCode}`).set('Authorization', `Bearer ${member.token}`);

  return { admin, member, groupId };
};

describe('Expense Module', () => {
  describe('POST /api/v1/groups/:groupId/expenses', () => {
    it('creates an equal-split expense between two members', async () => {
      const { admin, member, groupId } = await createGroupWithTwoMembers();

      const res = await request(app)
        .post(`/api/v1/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Dinner',
          amount: 50,
          splitType: 'equal',
          payers: [{ user: admin.user._id, amount: 50 }],
          participants: [{ user: admin.user._id }, { user: member.user._id }],
        });

      expect(res.status).toBe(201);
      expect(res.body.data.expense.splits).toHaveLength(2);
      const total = res.body.data.expense.splits.reduce((sum, s) => sum + s.amount, 0);
      expect(total).toBe(50);
    });

    it('rejects an expense where payer amounts do not sum to the total', async () => {
      const { admin, member, groupId } = await createGroupWithTwoMembers();

      const res = await request(app)
        .post(`/api/v1/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Broken payers',
          amount: 100,
          splitType: 'equal',
          payers: [{ user: admin.user._id, amount: 40 }],
          participants: [{ user: admin.user._id }, { user: member.user._id }],
        });

      expect(res.status).toBe(400);
    });

    it('rejects an expense involving a non-member', async () => {
      const { admin, groupId } = await createGroupWithTwoMembers();
      const outsider = await registerAndLogin();

      const res = await request(app)
        .post(`/api/v1/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Outsider expense',
          amount: 20,
          splitType: 'equal',
          payers: [{ user: admin.user._id, amount: 20 }],
          participants: [{ user: admin.user._id }, { user: outsider.user._id }],
        });

      expect(res.status).toBe(400);
    });

    it('supports percentage splits', async () => {
      const { admin, member, groupId } = await createGroupWithTwoMembers();

      const res = await request(app)
        .post(`/api/v1/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Groceries',
          amount: 100,
          splitType: 'percentage',
          payers: [{ user: admin.user._id, amount: 100 }],
          participants: [
            { user: admin.user._id, percentage: 70 },
            { user: member.user._id, percentage: 30 },
          ],
        });

      expect(res.status).toBe(201);
      const splits = res.body.data.expense.splits;
      expect(splits.find((s) => s.percentage === 70).amount).toBe(70);
      expect(splits.find((s) => s.percentage === 30).amount).toBe(30);
    });
  });

  describe('GET /api/v1/groups/:groupId/expenses/balances', () => {
    it('computes correct net balances after one expense', async () => {
      const { admin, member, groupId } = await createGroupWithTwoMembers();

      await request(app)
        .post(`/api/v1/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Hotel',
          amount: 100,
          splitType: 'equal',
          payers: [{ user: admin.user._id, amount: 100 }],
          participants: [{ user: admin.user._id }, { user: member.user._id }],
        });

      const res = await request(app)
        .get(`/api/v1/groups/${groupId}/expenses/balances`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(res.status).toBe(200);
      const balances = res.body.data.balances;
      const adminBalance = balances.find((b) => b.user === admin.user._id.toString());
      const memberBalance = balances.find((b) => b.user === member.user._id.toString());
      expect(adminBalance.netBalance).toBe(50); // paid 100, owes 50 -> net +50
      expect(memberBalance.netBalance).toBe(-50); // paid 0, owes 50 -> net -50
    });
  });

  describe('PATCH & DELETE /api/v1/groups/:groupId/expenses/:expenseId', () => {
    it('allows the creator to edit an expense and logs history', async () => {
      const { admin, member, groupId } = await createGroupWithTwoMembers();

      const createRes = await request(app)
        .post(`/api/v1/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Taxi',
          amount: 20,
          splitType: 'equal',
          payers: [{ user: admin.user._id, amount: 20 }],
          participants: [{ user: admin.user._id }, { user: member.user._id }],
        });
      const expenseId = createRes.body.data.expense._id;

      const updateRes = await request(app)
        .patch(`/api/v1/groups/${groupId}/expenses/${expenseId}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ amount: 30 });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.expense.amount).toBe(30);

      const historyRes = await request(app)
        .get(`/api/v1/groups/${groupId}/expenses/${expenseId}/history`)
        .set('Authorization', `Bearer ${admin.token}`);
      expect(historyRes.body.data.history.length).toBeGreaterThanOrEqual(2); // created + updated
    });

    it('prevents a non-creator, non-admin member from deleting an expense', async () => {
      const { admin, member, groupId } = await createGroupWithTwoMembers();

      const createRes = await request(app)
        .post(`/api/v1/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Snacks',
          amount: 10,
          splitType: 'equal',
          payers: [{ user: admin.user._id, amount: 10 }],
          participants: [{ user: admin.user._id }, { user: member.user._id }],
        });
      const expenseId = createRes.body.data.expense._id;

      const deleteRes = await request(app)
        .delete(`/api/v1/groups/${groupId}/expenses/${expenseId}`)
        .set('Authorization', `Bearer ${member.token}`);

      expect(deleteRes.status).toBe(403);
    });
  });

  describe('POST /api/v1/groups/:groupId/expenses/:expenseId/comments', () => {
    it('adds a comment to an expense', async () => {
      const { admin, member, groupId } = await createGroupWithTwoMembers();

      const createRes = await request(app)
        .post(`/api/v1/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Movies',
          amount: 40,
          splitType: 'equal',
          payers: [{ user: admin.user._id, amount: 40 }],
          participants: [{ user: admin.user._id }, { user: member.user._id }],
        });
      const expenseId = createRes.body.data.expense._id;

      const commentRes = await request(app)
        .post(`/api/v1/groups/${groupId}/expenses/${expenseId}/comments`)
        .set('Authorization', `Bearer ${member.token}`)
        .send({ text: 'Great movie!' });

      expect(commentRes.status).toBe(201);
      expect(commentRes.body.data.expense.comments).toHaveLength(1);
    });
  });
});
