const { body, param, query } = require('express-validator');

const mongoIdParam = (name) => param(name).isMongoId().withMessage(`Invalid ${name}`);

const groupIdParamValidator = [mongoIdParam('groupId')];

const rechargeValidator = [
  mongoIdParam('groupId'),
  body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be greater than zero'),
  body('note').optional().trim().isLength({ max: 300 }),
];

const withdrawValidator = [
  mongoIdParam('groupId'),
  body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be greater than zero'),
  body('note').optional().trim().isLength({ max: 300 }),
];

const listTransactionsValidator = [
  mongoIdParam('groupId'),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
];

module.exports = { groupIdParamValidator, rechargeValidator, withdrawValidator, listTransactionsValidator };
