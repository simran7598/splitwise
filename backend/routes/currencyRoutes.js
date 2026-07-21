const express = require('express');
const currencyController = require('../controllers/currencyController');
const validate = require('../middlewares/validate');
const { getRatesValidator, convertValidator } = require('../validators/currencyValidator');

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Currency
 *   description: Exchange rate lookups and conversion (multi-currency expense support)
 */

router.get('/supported', currencyController.getSupportedCurrencies);
router.get('/rates', getRatesValidator, validate, currencyController.getRates);
router.get('/convert', convertValidator, validate, currencyController.convertAmount);

module.exports = router;
