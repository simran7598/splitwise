const { body, param, query } = require('express-validator');
const { SPLIT_TYPES } = require('../models/Expense');

const mongoIdParam = (name) => param(name).isMongoId().withMessage(`Invalid ${name}`);

const payersAndParticipantsBase = [
  body('payers').isArray({ min: 1 }).withMessage('At least one payer is required'),
  body('payers.*.user').isMongoId().withMessage('Invalid payer user id'),
  body('payers.*.amount').isFloat({ min: 0.01 }).withMessage('Payer amount must be greater than zero'),
  body('participants').isArray({ min: 1 }).withMessage('At least one participant is required'),
  body('participants.*.user').isMongoId().withMessage('Invalid participant user id'),
];

const createExpenseValidator = [
  mongoIdParam('groupId'),
  body('description').trim().notEmpty().withMessage('Description is required').isLength({ max: 120 }),
  body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be greater than zero'),
  body('currency').optional().isLength({ min: 3, max: 3 }),
  body('category').optional().trim().isLength({ max: 40 }),
  body('splitType').isIn(SPLIT_TYPES).withMessage(`splitType must be one of: ${SPLIT_TYPES.join(', ')}`),
  ...payersAndParticipantsBase,
  body('notes').optional().trim().isLength({ max: 1000 }),
  body('tags').optional().isArray(),
  body('expenseDate').optional().isISO8601().withMessage('expenseDate must be a valid date'),
];

const updateExpenseValidator = [
  mongoIdParam('groupId'),
  mongoIdParam('expenseId'),
  body('description').optional().trim().isLength({ max: 120 }),
  body('amount').optional().isFloat({ min: 0.01 }),
  body('category').optional().trim().isLength({ max: 40 }),
  body('splitType').optional().isIn(SPLIT_TYPES),
  body('payers').optional().isArray({ min: 1 }),
  body('participants').optional().isArray({ min: 1 }),
  body('notes').optional().trim().isLength({ max: 1000 }),
  body('tags').optional().isArray(),
  body('expenseDate').optional().isISO8601(),
];

const groupIdParamValidator = [mongoIdParam('groupId')];
const expenseIdParamValidator = [mongoIdParam('groupId'), mongoIdParam('expenseId')];

const listExpensesValidator = [
  mongoIdParam('groupId'),
  query('category').optional().trim(),
  query('tag').optional().trim(),
  query('from').optional().isISO8601(),
  query('to').optional().isISO8601(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
];

const addCommentValidator = [
  mongoIdParam('groupId'),
  mongoIdParam('expenseId'),
  body('text').trim().notEmpty().withMessage('Comment text is required').isLength({ max: 500 }),
];

module.exports = {
  createExpenseValidator,
  updateExpenseValidator,
  groupIdParamValidator,
  expenseIdParamValidator,
  listExpensesValidator,
  addCommentValidator,
};
