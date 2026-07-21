const request = require('supertest');
const app = require('../app');
const { User } = require('../models/User');

const registerAndLogin = async (role = 'user') => {
  const payload = {
    name: 'Test User',
    email: `user${Date.now()}${Math.random()}@example.com`,
    password: 'StrongPass1',
  };
  await request(app).post('/api/v1/auth/register').send(payload);
  const user = await User.findOne({ email: payload.email });
  user.isEmailVerified = true;
  if (role !== 'user') user.role = role;
  await user.save({ validateBeforeSave: false });

  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: payload.email, password: payload.password });

  return { user, token: loginRes.body.data.accessToken };
};

describe('Admin Module', () => {
  describe('Authorization', () => {
    it('rejects a regular user from accessing admin endpoints', async () => {
      const user = await registerAndLogin();

      const res = await request(app).get('/api/v1/admin/users').set('Authorization', `Bearer ${user.token}`);
      expect(res.status).toBe(403);
    });

    it('allows a platform_admin to access admin endpoints', async () => {
      const admin = await registerAndLogin('platform_admin');

      const res = await request(app).get('/api/v1/admin/users').set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(200);
    });
  });

  describe('User management', () => {
    it('lists users with search filtering', async () => {
      const admin = await registerAndLogin('platform_admin');
      await registerAndLogin();

      const res = await request(app)
        .get('/api/v1/admin/users?search=Test')
        .set('Authorization', `Bearer ${admin.token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.items.length).toBeGreaterThan(0);
    });

    it('blocks and unblocks a user, and the blocked user cannot log in', async () => {
      const admin = await registerAndLogin('platform_admin');
      const target = await registerAndLogin();

      const blockRes = await request(app)
        .patch(`/api/v1/admin/users/${target.user._id}/block`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ reason: 'Suspicious activity' });
      expect(blockRes.status).toBe(200);
      expect(blockRes.body.data.user.isBlocked).toBe(true);

      const meRes = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${target.token}`);
      expect(meRes.status).toBe(403);

      const unblockRes = await request(app)
        .patch(`/api/v1/admin/users/${target.user._id}/unblock`)
        .set('Authorization', `Bearer ${admin.token}`);
      expect(unblockRes.status).toBe(200);
      expect(unblockRes.body.data.user.isBlocked).toBe(false);
    });

    it('prevents blocking another platform admin', async () => {
      const admin = await registerAndLogin('platform_admin');
      const otherAdmin = await registerAndLogin('platform_admin');

      const res = await request(app)
        .patch(`/api/v1/admin/users/${otherAdmin.user._id}/block`)
        .set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(403);
    });

    it('changes a user role and logs the change', async () => {
      const admin = await registerAndLogin('platform_admin');
      const target = await registerAndLogin();

      const res = await request(app)
        .patch(`/api/v1/admin/users/${target.user._id}/role`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ role: 'group_admin' });

      expect(res.status).toBe(200);
      expect(res.body.data.user.role).toBe('group_admin');

      const logRes = await request(app)
        .get('/api/v1/admin/activity-log')
        .set('Authorization', `Bearer ${admin.token}`);
      expect(logRes.body.data.items.some((l) => l.action === 'user_role_changed')).toBe(true);
    });
  });

  describe('Group management', () => {
    it('suspends and unsuspends a group', async () => {
      const admin = await registerAndLogin('platform_admin');
      const owner = await registerAndLogin();

      const createRes = await request(app)
        .post('/api/v1/groups')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ name: 'Suspicious Group' });
      const groupId = createRes.body.data.group._id;

      const suspendRes = await request(app)
        .patch(`/api/v1/admin/groups/${groupId}/suspend`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ reason: 'Policy violation' });
      expect(suspendRes.status).toBe(200);
      expect(suspendRes.body.data.group.settings.isArchived).toBe(true);

      const unsuspendRes = await request(app)
        .patch(`/api/v1/admin/groups/${groupId}/unsuspend`)
        .set('Authorization', `Bearer ${admin.token}`);
      expect(unsuspendRes.status).toBe(200);
      expect(unsuspendRes.body.data.group.settings.isArchived).toBe(false);
    });
  });

  describe('Platform analytics', () => {
    it('returns aggregate platform stats', async () => {
      const admin = await registerAndLogin('platform_admin');
      await registerAndLogin();
      await registerAndLogin();

      const res = await request(app).get('/api/v1/admin/analytics').set('Authorization', `Bearer ${admin.token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.totalUsers).toBeGreaterThanOrEqual(3);
      expect(res.body.data).toHaveProperty('totalGroups');
      expect(res.body.data).toHaveProperty('expenseVolume');
    });
  });

  describe('Reports / moderation', () => {
    it('lets any user submit a report, and an admin resolve it', async () => {
      const reporter = await registerAndLogin();
      const target = await registerAndLogin();
      const admin = await registerAndLogin('platform_admin');

      const reportRes = await request(app)
        .post('/api/v1/admin/reports')
        .set('Authorization', `Bearer ${reporter.token}`)
        .send({ targetType: 'user', targetUser: target.user._id, reason: 'harassment', description: 'Rude messages' });
      expect(reportRes.status).toBe(201);
      const reportId = reportRes.body.data.report._id;

      const listRes = await request(app)
        .get('/api/v1/admin/reports?status=pending')
        .set('Authorization', `Bearer ${admin.token}`);
      expect(listRes.body.data.items.some((r) => r._id === reportId)).toBe(true);

      const resolveRes = await request(app)
        .patch(`/api/v1/admin/reports/${reportId}/resolve`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ resolutionNote: 'Warned the user' });
      expect(resolveRes.status).toBe(200);
      expect(resolveRes.body.data.report.status).toBe('resolved');
    });

    it('rejects a user reporting themselves', async () => {
      const reporter = await registerAndLogin();

      const res = await request(app)
        .post('/api/v1/admin/reports')
        .set('Authorization', `Bearer ${reporter.token}`)
        .send({ targetType: 'user', targetUser: reporter.user._id, reason: 'spam' });

      expect(res.status).toBe(400);
    });
  });

  describe('Settings', () => {
    it('seeds default settings on first fetch and allows updating one', async () => {
      const admin = await registerAndLogin('platform_admin');

      const getRes = await request(app).get('/api/v1/admin/settings').set('Authorization', `Bearer ${admin.token}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.data.settings.length).toBeGreaterThan(0);

      const updateRes = await request(app)
        .patch('/api/v1/admin/settings/maintenanceMode')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ value: true });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.setting.value).toBe(true);
    });
  });
});
