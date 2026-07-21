const { param, query } = require('express-validator');

const mongoIdParam = (name) => param(name).isMongoId().withMessage(`Invalid ${name}`);

const groupIdParamValidator = [mongoIdParam('groupId')];

const spendOverTimeValidator = [
  mongoIdParam('groupId'),
  query('granularity')
    .optional()
    .isIn(['daily', 'weekly', 'monthly', 'yearly'])
    .withMessage('granularity must be one of: daily, weekly, monthly, yearly'),
];

module.exports = { groupIdParamValidator, spendOverTimeValidator };
