const crypto = require('crypto');

/**
 * Verifies a Razorpay payment signature after checkout completes on the client.
 * Razorpay's documented verification formula: HMAC-SHA256(order_id + "|" + payment_id, key_secret)
 * must equal the signature the client received back from Razorpay Checkout.
 *
 * This is pure local cryptography - no network call to Razorpay is needed to verify it.
 */
const verifyRazorpaySignature = ({ orderId, paymentId, signature, keySecret }) => {
  const expected = crypto.createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest('hex');

  // Use timing-safe comparison to avoid leaking signature validity via response timing
  const expectedBuffer = Buffer.from(expected, 'hex');
  const providedBuffer = Buffer.from(signature || '', 'hex');

  if (expectedBuffer.length !== providedBuffer.length) return false;
  return crypto.timingSafeEqual(expectedBuffer, providedBuffer);
};

/**
 * Verifies a Razorpay webhook payload signature.
 * Formula: HMAC-SHA256(rawRequestBody, webhookSecret) must equal the
 * X-Razorpay-Signature header value.
 */
const verifyRazorpayWebhookSignature = ({ rawBody, signature, webhookSecret }) => {
  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  const expectedBuffer = Buffer.from(expected, 'hex');
  const providedBuffer = Buffer.from(signature || '', 'hex');

  if (expectedBuffer.length !== providedBuffer.length) return false;
  return crypto.timingSafeEqual(expectedBuffer, providedBuffer);
};

module.exports = { verifyRazorpaySignature, verifyRazorpayWebhookSignature };
