const crypto = require('crypto');
const { verifyRazorpaySignature, verifyRazorpayWebhookSignature } = require('../../utils/paymentSecurity');

describe('paymentSecurity - verifyRazorpaySignature', () => {
  const keySecret = 'test_key_secret_123';
  const orderId = 'order_ABC123';
  const paymentId = 'pay_XYZ789';

  const validSignature = crypto.createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest('hex');

  it('accepts a correctly computed signature', () => {
    expect(verifyRazorpaySignature({ orderId, paymentId, signature: validSignature, keySecret })).toBe(true);
  });

  it('rejects a tampered signature', () => {
    const tampered = validSignature.slice(0, -1) + (validSignature.slice(-1) === 'a' ? 'b' : 'a');
    expect(verifyRazorpaySignature({ orderId, paymentId, signature: tampered, keySecret })).toBe(false);
  });

  it('rejects a signature computed with the wrong secret', () => {
    const wrongSecretSig = crypto.createHmac('sha256', 'wrong_secret').update(`${orderId}|${paymentId}`).digest('hex');
    expect(verifyRazorpaySignature({ orderId, paymentId, signature: wrongSecretSig, keySecret })).toBe(false);
  });

  it('rejects a signature for a different order/payment pair', () => {
    const sigForDifferentOrder = crypto
      .createHmac('sha256', keySecret)
      .update(`order_DIFFERENT|${paymentId}`)
      .digest('hex');
    expect(verifyRazorpaySignature({ orderId, paymentId, signature: sigForDifferentOrder, keySecret })).toBe(false);
  });

  it('rejects a missing signature without throwing', () => {
    expect(verifyRazorpaySignature({ orderId, paymentId, signature: undefined, keySecret })).toBe(false);
  });

  it('rejects an empty string signature without throwing', () => {
    expect(verifyRazorpaySignature({ orderId, paymentId, signature: '', keySecret })).toBe(false);
  });
});

describe('paymentSecurity - verifyRazorpayWebhookSignature', () => {
  const webhookSecret = 'test_webhook_secret';
  const rawBody = JSON.stringify({ event: 'payment.captured', payload: { id: 'pay_123' } });

  const validSignature = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');

  it('accepts a correctly computed webhook signature', () => {
    expect(verifyRazorpayWebhookSignature({ rawBody, signature: validSignature, webhookSecret })).toBe(true);
  });

  it('rejects a webhook signature when the body has been altered', () => {
    const alteredBody = JSON.stringify({ event: 'payment.captured', payload: { id: 'pay_999_INJECTED' } });
    expect(verifyRazorpayWebhookSignature({ rawBody: alteredBody, signature: validSignature, webhookSecret })).toBe(
      false
    );
  });

  it('rejects a webhook signature signed with the wrong secret', () => {
    const wrongSig = crypto.createHmac('sha256', 'not_the_real_secret').update(rawBody).digest('hex');
    expect(verifyRazorpayWebhookSignature({ rawBody, signature: wrongSig, webhookSecret })).toBe(false);
  });
});
