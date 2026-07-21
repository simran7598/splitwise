const axios = require('axios');
const CurrencyRate = require('../models/CurrencyRate');
const logger = require('./logger');
const ApiError = require('./ApiError');

const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const EXCHANGE_RATE_API_BASE = process.env.EXCHANGE_RATE_API_URL || 'https://open.er-api.com/v6/latest';

// In-memory cache: { [baseCurrency]: { rates: {...}, fetchedAt: Date } }
const memoryCache = new Map();

const isFresh = (fetchedAt) => Date.now() - new Date(fetchedAt).getTime() < CACHE_TTL_MS;

/**
 * Returns a { [currencyCode]: rate } map for the given base currency,
 * using an in-memory cache, then a DB cache, then a live API call - in that
 * order of preference - to minimize both latency and external API usage.
 */
const getRates = async (base) => {
  const baseCode = base.toUpperCase();

  const cached = memoryCache.get(baseCode);
  if (cached && isFresh(cached.fetchedAt)) {
    return cached.rates;
  }

  const dbCached = await CurrencyRate.findOne({ base: baseCode });
  if (dbCached && isFresh(dbCached.fetchedAt)) {
    const rates = Object.fromEntries(dbCached.rates);
    memoryCache.set(baseCode, { rates, fetchedAt: dbCached.fetchedAt });
    return rates;
  }

  try {
    const { data } = await axios.get(`${EXCHANGE_RATE_API_BASE}/${baseCode}`, { timeout: 8000 });
    const rates = data.rates || data.conversion_rates;
    if (!rates) throw new Error('Exchange rate API returned no rates');

    await CurrencyRate.findOneAndUpdate(
      { base: baseCode },
      { base: baseCode, rates, fetchedAt: new Date() },
      { upsert: true, new: true }
    );
    memoryCache.set(baseCode, { rates, fetchedAt: new Date() });

    return rates;
  } catch (err) {
    logger.error(`Exchange rate fetch failed for base ${baseCode}: ${err.message}`);

    if (dbCached) {
      logger.warn(`Using stale exchange rates for ${baseCode} (fetched ${dbCached.fetchedAt})`);
      const rates = Object.fromEntries(dbCached.rates);
      memoryCache.set(baseCode, { rates, fetchedAt: dbCached.fetchedAt });
      return rates;
    }

    throw ApiError.internal('Could not fetch exchange rates and no cached rates are available');
  }
};

/**
 * Converts an amount from one currency to another using live/cached rates.
 * Returns the converted amount rounded to 2 decimal places.
 */
const convert = async (amount, fromCurrency, toCurrency) => {
  const from = fromCurrency.toUpperCase();
  const to = toCurrency.toUpperCase();

  if (from === to) return amount;

  const rates = await getRates(from);
  const rate = rates[to];

  if (rate === undefined) {
    throw ApiError.badRequest(`No exchange rate available from ${from} to ${to}`);
  }

  return Math.round(amount * rate * 100) / 100;
};

module.exports = { getRates, convert };
