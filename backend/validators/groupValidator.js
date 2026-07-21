const { body, param } = require('express-validator');
const { GROUP_CATEGORIES } = require('../models/Group');

const mongoIdParam = (name) => param(name).isMongoId().withMessage(`Invalid ${name}`);

const createGroupValidator = [
  body('name').trim().notEmpty().withMessage('Group name is required').isLength({ min: 2, max: 80 }),
  body('description').optional().trim().isLength({ max: 300 }),
  body('category').optional().isIn(GROUP_CATEGORIES).withMessage('Invalid category'),
  body('defaultCurrency').optional().isLength({ min: 3, max: 3 }).withMessage('Currency must be a 3-letter ISO code'),
];

const updateGroupValidator = [
  mongoIdParam('groupId'),
  body('name').optional().trim().isLength({ min: 2, max: 80 }),
  body('description').optional().trim().isLength({ max: 300 }),
  body('category').optional().isIn(GROUP_CATEGORIES),
  body('defaultCurrency').optional().isLength({ min: 3, max: 3 }),
];

const groupIdParamValidator = [mongoIdParam('groupId')];

const memberActionValidator = [mongoIdParam('groupId'), mongoIdParam('userId')];

const promoteMemberValidator = [
  mongoIdParam('groupId'),
  mongoIdParam('userId'),
  body('role').isIn(['admin', 'member']).withMessage('Role must be admin or member'),
];

const inviteMemberValidator = [
  mongoIdParam('groupId'),
  body('email').trim().notEmpty().isEmail().withMessage('A valid email is required').normalizeEmail(),
];

const invitationIdValidator = [param('invitationId').isMongoId().withMessage('Invalid invitation id')];

const inviteCodeValidator = [param('inviteCode').trim().notEmpty().withMessage('Invite code is required')];

const joinRequestActionValidator = [
  mongoIdParam('groupId'),
  param('requestId').isMongoId().withMessage('Invalid request id'),
];

module.exports = {
  createGroupValidator,
  updateGroupValidator,
  groupIdParamValidator,
  memberActionValidator,
  promoteMemberValidator,
  inviteMemberValidator,
  invitationIdValidator,
  inviteCodeValidator,
  joinRequestActionValidator,
};
