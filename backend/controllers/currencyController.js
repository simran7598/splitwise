const currencyConverter = require('../utils/currencyConverter');
const catchAsync = require('../utils/catchAsync');
const ApiResponse = require('../utils/ApiResponse');

const SUPPORTED_CURRENCIES = [
  'USD', 'EUR', 'GBP', 'INR', 'JPY', 'AUD', 'CAD', 'CHF', 'CNY', 'SGD', 'AED', 'ZAR',
];

const getSupportedCurrencies = catchAsync(async (req, res) => {
  return new ApiResponse(200, { currencies: SUPPORTED_CURRENCIES }, 'Supported currencies fetched').send(res);
});

const getRates = catchAsync(async (req, res) => {
  const base = (req.query.base || 'USD').toUpperCase();
  const rates = await currencyConverter.getRates(base);
  return new ApiResponse(200, { base, rates }, 'Exchange rates fetched successfully').send(res);
});

const convertAmount = catchAsync(async (req, res) => {
  const { amount, from, to } = req.query;
  const converted = await currencyConverter.convert(Number(amount), from, to);
  return new ApiResponse(
    200,
    { amount: Number(amount), from: from.toUpperCase(), to: to.toUpperCase(), converted },
    'Amount converted successfully'
  ).send(res);
});

module.exports = { getSupportedCurrencies, getRates, convertAmount };
