const { param, query, body } = require('express-validator');
const { ROLES } = require('../models/User');
const { REPORT_REASONS } = require('../models/Report');

const mongoIdParam = (name) => param(name).isMongoId().withMessage(`Invalid ${name}`);

const userIdParamValidator = [mongoIdParam('userId')];
const groupIdParamValidator = [mongoIdParam('groupId')];
const reportIdParamValidator = [mongoIdParam('reportId')];

const listUsersValidator = [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('role').optional().isIn(ROLES),
  query('isBlocked').optional().isBoolean(),
];

const listGroupsValidator = [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('isArchived').optional().isBoolean(),
];

const blockUserValidator = [mongoIdParam('userId'), body('reason').optional().trim().isLength({ max: 300 })];

const changeRoleValidator = [
  mongoIdParam('userId'),
  body('role').isIn(ROLES).withMessage(`role must be one of: ${ROLES.join(', ')}`),
];

const suspendGroupValidator = [mongoIdParam('groupId'), body('reason').optional().trim().isLength({ max: 300 })];

const submitReportValidator = [
  body('targetType').isIn(['user', 'group']).withMessage('targetType must be "user" or "group"'),
  body('targetUser').if(body('targetType').equals('user')).isMongoId().withMessage('Invalid targetUser id'),
  body('targetGroup').if(body('targetType').equals('group')).isMongoId().withMessage('Invalid targetGroup id'),
  body('reason').isIn(REPORT_REASONS).withMessage(`reason must be one of: ${REPORT_REASONS.join(', ')}`),
  body('description').optional().trim().isLength({ max: 1000 }),
];

const resolveReportValidator = [
  reportIdParamValidator[0],
  body('resolutionNote').optional().trim().isLength({ max: 500 }),
];

const listReportsValidator = [
  query('status').optional().isIn(['pending', 'resolved', 'dismissed']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
];

const listPaymentsValidator = [
  query('status').optional().isIn(['created', 'succeeded', 'failed', 'refunded']),
  query('gateway').optional().isIn(['stripe', 'razorpay']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
];

const updateSettingValidator = [
  param('key').trim().notEmpty().withMessage('Setting key is required'),
  body('value').exists().withMessage('value is required'),
];

module.exports = {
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
};
