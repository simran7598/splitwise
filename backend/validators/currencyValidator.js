const { query } = require('express-validator');

const getRatesValidator = [query('base').optional().isLength({ min: 3, max: 3 }).withMessage('base must be a 3-letter currency code')];

const convertValidator = [
  query('amount').isFloat({ min: 0.01 }).withMessage('amount must be greater than zero'),
  query('from').isLength({ min: 3, max: 3 }).withMessage('from must be a 3-letter currency code'),
  query('to').isLength({ min: 3, max: 3 }).withMessage('to must be a 3-letter currency code'),
];

module.exports = { getRatesValidator, convertValidator };
