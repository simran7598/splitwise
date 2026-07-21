const { body, param } = require('express-validator');

const mongoIdParam = (name) => param(name).isMongoId().withMessage(`Invalid ${name}`);

const groupIdParamValidator = [mongoIdParam('groupId')];

const rechargeIntentValidator = [
  mongoIdParam('groupId'),
  body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be greater than zero'),
];

const settlementIntentValidator = [
  mongoIdParam('groupId'),
  body('payee').isMongoId().withMessage('Invalid payee id'),
  body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be greater than zero'),
  body('note').optional().trim().isLength({ max: 300 }),
];

const verifyRazorpayValidator = [
  mongoIdParam('groupId'),
  body('razorpayOrderId').trim().notEmpty().withMessage('razorpayOrderId is required'),
  body('razorpayPaymentId').trim().notEmpty().withMessage('razorpayPaymentId is required'),
  body('razorpaySignature').trim().notEmpty().withMessage('razorpaySignature is required'),
];

module.exports = {
  groupIdParamValidator,
  rechargeIntentValidator,
  settlementIntentValidator,
  verifyRazorpayValidator,
};
