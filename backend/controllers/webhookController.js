const paymentService = require('../services/paymentService');
const catchAsync = require('../utils/catchAsync');
const logger = require('../utils/logger');

const stripeWebhook = catchAsync(async (req, res) => {
  const signature = req.headers['stripe-signature'];
  try {
    const result = await paymentService.handleStripeWebhook(req.body, signature);
    res.status(200).json(result);
  } catch (err) {
    logger.error(`Stripe webhook error: ${err.message}`);
    res.status(400).json({ success: false, message: err.message });
  }
});

const razorpayWebhook = catchAsync(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  try {
    const result = await paymentService.handleRazorpayWebhook(req.body, signature);
    res.status(200).json(result);
  } catch (err) {
    logger.error(`Razorpay webhook error: ${err.message}`);
    res.status(400).json({ success: false, message: err.message });
  }
});

module.exports = { stripeWebhook, razorpayWebhook };
