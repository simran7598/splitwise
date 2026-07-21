const { body, param } = require('express-validator');
const { SETTLEMENT_METHODS } = require('../models/Settlement');

const mongoIdParam = (name) => param(name).isMongoId().withMessage(`Invalid ${name}`);

const groupIdParamValidator = [mongoIdParam('groupId')];

const createSettlementValidator = [
  mongoIdParam('groupId'),
  body('payer').isMongoId().withMessage('Invalid payer id'),
  body('payee').isMongoId().withMessage('Invalid payee id'),
  body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be greater than zero'),
  body('method').optional().isIn(SETTLEMENT_METHODS).withMessage(`Method must be one of: ${SETTLEMENT_METHODS.join(', ')}`),
  body('note').optional().trim().isLength({ max: 300 }),
  body('settledAt').optional().isISO8601().withMessage('settledAt must be a valid date'),
];

module.exports = { groupIdParamValidator, createSettlementValidator };
