const express = require('express');
const webhookController = require('../controllers/webhookController');

const router = express.Router();

// IMPORTANT: these routes must NOT go through express.json() - Stripe/Razorpay
// signature verification requires the exact raw request bytes. app.js mounts
// this router with express.raw() BEFORE the global json() body parser.
router.post('/stripe', express.raw({ type: 'application/json' }), webhookController.stripeWebhook);
router.post('/razorpay', express.raw({ type: 'application/json' }), webhookController.razorpayWebhook);

module.exports = router;
