const { body, param } = require('express-validator');
const { INTERVALS } = require('../utils/recurrenceCalculator');

const mongoIdParam = (name) => param(name).isMongoId().withMessage(`Invalid ${name}`);

const groupIdParamValidator = [mongoIdParam('groupId')];
const billIdParamValidator = [mongoIdParam('groupId'), mongoIdParam('billId')];

const createRecurringBillValidator = [
  mongoIdParam('groupId'),
  body('description').trim().notEmpty().withMessage('Description is required').isLength({ max: 120 }),
  body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be greater than zero'),
  body('currency').optional().isLength({ min: 3, max: 3 }),
  body('category').optional().trim().isLength({ max: 40 }),
  body('splitType').isIn(['equal', 'exact', 'percentage', 'shares']).withMessage('Invalid splitType'),
  body('payers').isArray({ min: 1 }).withMessage('At least one payer is required'),
  body('payers.*.user').isMongoId().withMessage('Invalid payer user id'),
  body('payers.*.amount').isFloat({ min: 0.01 }).withMessage('Payer amount must be greater than zero'),
  body('participants').isArray({ min: 1 }).withMessage('At least one participant is required'),
  body('participants.*.user').isMongoId().withMessage('Invalid participant user id'),
  body('interval').isIn(INTERVALS).withMessage(`interval must be one of: ${INTERVALS.join(', ')}`),
  body('customIntervalDays')
    .if(body('interval').equals('custom'))
    .isInt({ min: 1 })
    .withMessage('customIntervalDays is required and must be a positive integer when interval is "custom"'),
  body('startDate').optional().isISO8601().withMessage('startDate must be a valid date'),
  body('autoGenerate').optional().isBoolean(),
  body('reminderDaysBefore').optional().isInt({ min: 0, max: 30 }),
];

const updateRecurringBillValidator = [
  mongoIdParam('groupId'),
  mongoIdParam('billId'),
  body('description').optional().trim().isLength({ max: 120 }),
  body('amount').optional().isFloat({ min: 0.01 }),
  body('category').optional().trim().isLength({ max: 40 }),
  body('splitType').optional().isIn(['equal', 'exact', 'percentage', 'shares']),
  body('payers').optional().isArray({ min: 1 }),
  body('participants').optional().isArray({ min: 1 }),
  body('interval').optional().isIn(INTERVALS),
  body('reminderDaysBefore').optional().isInt({ min: 0, max: 30 }),
  body('autoGenerate').optional().isBoolean(),
];

const pauseResumeValidator = [
  mongoIdParam('groupId'),
  mongoIdParam('billId'),
  body('isActive').isBoolean().withMessage('isActive must be true or false'),
];

module.exports = {
  groupIdParamValidator,
  billIdParamValidator,
  createRecurringBillValidator,
  updateRecurringBillValidator,
  pauseResumeValidator,
};
