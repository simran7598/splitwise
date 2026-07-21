const mongoose = require('mongoose');

const currencyRateSchema = new mongoose.Schema(
  {
    base: {
      type: String,
      required: true,
      uppercase: true,
      unique: true,
    },
    rates: {
      type: Map,
      of: Number,
      required: true,
    },
    fetchedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

const CurrencyRate = mongoose.model('CurrencyRate', currencyRateSchema);

module.exports = CurrencyRate;
