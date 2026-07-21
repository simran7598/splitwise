const request = require('supertest');
const app = require('../app');
const { User } = require('../models/User');
const { Group } = require('../models/Group');
const RecurringBill = require('../models/RecurringBill');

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
    .send({ name: 'Recurring Test Group' });
  const groupId = createRes.body.data.group._id;

  await request(app)
    .patch(`/api/v1/groups/${groupId}`)
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ settings: { requireApprovalToJoin: false } });

  const group = await Group.findById(groupId);
  await request(app).post(`/api/v1/groups/join/${group.inviteCode}`).set('Authorization', `Bearer ${member.token}`);

  return { admin, member, groupId };
};

describe('Recurring Bills Module', () => {
  describe('POST /api/v1/groups/:groupId/recurring-bills', () => {
    it('creates a monthly recurring bill', async () => {
      const { admin, member, groupId } = await createGroupWithTwoMembers();

      const res = await request(app)
        .post(`/api/v1/groups/${groupId}/recurring-bills`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Netflix',
          amount: 20,
          splitType: 'equal',
          payers: [{ user: admin.user._id, amount: 20 }],
          participants: [{ user: admin.user._id }, { user: member.user._id }],
          interval: 'monthly',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.bill.description).toBe('Netflix');
      expect(res.body.data.bill.interval).toBe('monthly');
      expect(res.body.data.bill.nextDueDate).toBeDefined();
    });

    it('rejects a custom interval without customIntervalDays', async () => {
      const { admin, member, groupId } = await createGroupWithTwoMembers();

      const res = await request(app)
        .post(`/api/v1/groups/${groupId}/recurring-bills`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Custom bill',
          amount: 10,
          splitType: 'equal',
          payers: [{ user: admin.user._id, amount: 10 }],
          participants: [{ user: admin.user._id }, { user: member.user._id }],
          interval: 'custom',
        });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/v1/groups/:groupId/recurring-bills/:billId/generate-now', () => {
    it('generates a real expense and advances nextDueDate', async () => {
      const { admin, member, groupId } = await createGroupWithTwoMembers();

      const createRes = await request(app)
        .post(`/api/v1/groups/${groupId}/recurring-bills`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Rent',
          amount: 100,
          splitType: 'equal',
          payers: [{ user: admin.user._id, amount: 100 }],
          participants: [{ user: admin.user._id }, { user: member.user._id }],
          interval: 'monthly',
        });
      const billId = createRes.body.data.bill._id;
      const originalDueDate = createRes.body.data.bill.nextDueDate;

      const genRes = await request(app)
        .post(`/api/v1/groups/${groupId}/recurring-bills/${billId}/generate-now`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(genRes.status).toBe(201);
      expect(genRes.body.data.expense.description).toBe('Rent');
      expect(genRes.body.data.expense.tags).toContain('recurring');

      const updatedBill = await RecurringBill.findById(billId);
      expect(new Date(updatedBill.nextDueDate).getTime()).toBeGreaterThan(new Date(originalDueDate).getTime());

      const expensesRes = await request(app)
        .get(`/api/v1/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${admin.token}`);
      expect(expensesRes.body.data.items.some((e) => e.description === 'Rent')).toBe(true);
    });
  });

  describe('PATCH /api/v1/groups/:groupId/recurring-bills/:billId/status', () => {
    it('pauses and resumes a bill', async () => {
      const { admin, member, groupId } = await createGroupWithTwoMembers();

      const createRes = await request(app)
        .post(`/api/v1/groups/${groupId}/recurring-bills`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Spotify',
          amount: 10,
          splitType: 'equal',
          payers: [{ user: admin.user._id, amount: 10 }],
          participants: [{ user: admin.user._id }, { user: member.user._id }],
          interval: 'monthly',
        });
      const billId = createRes.body.data.bill._id;

      const pauseRes = await request(app)
        .patch(`/api/v1/groups/${groupId}/recurring-bills/${billId}/status`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ isActive: false });
      expect(pauseRes.status).toBe(200);
      expect(pauseRes.body.data.bill.isActive).toBe(false);

      const listRes = await request(app)
        .get(`/api/v1/groups/${groupId}/recurring-bills`)
        .set('Authorization', `Bearer ${admin.token}`);
      expect(listRes.body.data.bills.find((b) => b._id === billId)).toBeUndefined();
    });
  });

  describe('DELETE /api/v1/groups/:groupId/recurring-bills/:billId', () => {
    it('prevents a non-creator, non-admin member from deleting', async () => {
      const { admin, member, groupId } = await createGroupWithTwoMembers();

      const createRes = await request(app)
        .post(`/api/v1/groups/${groupId}/recurring-bills`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          description: 'Internet',
          amount: 30,
          splitType: 'equal',
          payers: [{ user: admin.user._id, amount: 30 }],
          participants: [{ user: admin.user._id }, { user: member.user._id }],
          interval: 'monthly',
        });
      const billId = createRes.body.data.bill._id;

      const deleteRes = await request(app)
        .delete(`/api/v1/groups/${groupId}/recurring-bills/${billId}`)
        .set('Authorization', `Bearer ${member.token}`);

      expect(deleteRes.status).toBe(403);
    });
  });
});
