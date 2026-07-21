const express = require('express');
const adminController = require('../controllers/adminController');
const validate = require('../middlewares/validate');
const { authenticate } = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const {
  userIdParamValidator,
  groupIdParamValidator,
  reportIdParamValidator,
  listUsersValidator,
  listGroupsValidator,
  blockUserValidator,
  changeRoleValidator,
  suspendGroupValidator,
  submitReportValidator,
  resolveReportValidator,
  listReportsValidator,
  listPaymentsValidator,
  updateSettingValidator,
} = require('../validators/adminValidator');

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Admin
 *   description: Platform administration - user/group moderation, analytics, reports, settings, audit log
 */

router.use(authenticate);

// Any authenticated user can report a user or group - not admin-only.
router.post('/reports', submitReportValidator, validate, adminController.submitReport);

// Everything below requires the platform_admin role.
router.use(authorize('platform_admin'));

router.get('/users', listUsersValidator, validate, adminController.listUsers);
router.get('/users/:userId', userIdParamValidator, validate, adminController.getUserDetail);
router.patch('/users/:userId/block', blockUserValidator, validate, adminController.blockUser);
router.patch('/users/:userId/unblock', userIdParamValidator, validate, adminController.unblockUser);
router.patch('/users/:userId/role', changeRoleValidator, validate, adminController.changeUserRole);
router.delete('/users/:userId', userIdParamValidator, validate, adminController.deleteUser);

router.get('/groups', listGroupsValidator, validate, adminController.listGroups);
router.get('/groups/:groupId', groupIdParamValidator, validate, adminController.getGroupDetail);
router.patch('/groups/:groupId/suspend', suspendGroupValidator, validate, adminController.suspendGroup);
router.patch('/groups/:groupId/unsuspend', groupIdParamValidator, validate, adminController.unsuspendGroup);
router.delete('/groups/:groupId', groupIdParamValidator, validate, adminController.deleteGroup);

router.get('/analytics', adminController.getPlatformAnalytics);
router.get('/payments', listPaymentsValidator, validate, adminController.listPayments);

router.get('/reports', listReportsValidator, validate, adminController.listReports);
router.patch('/reports/:reportId/resolve', resolveReportValidator, validate, adminController.resolveReport);
router.patch('/reports/:reportId/dismiss', resolveReportValidator, validate, adminController.dismissReport);

router.get('/activity-log', adminController.listActivityLog);

router.get('/settings', adminController.getSettings);
router.patch('/settings/:key', updateSettingValidator, validate, adminController.updateSetting);

module.exports = router;
