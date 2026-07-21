// Stripe and Razorpay are mocked at the SDK boundary: our own business logic
// (payment record creation, webhook signature verification, wallet crediting,
// settlement creation) is real and runs against a real database; only the
// actual network calls to Stripe/Razorpay's servers are stubbed out.
const mockPaymentIntentsCreate = jest.fn();
const mockConstructEvent = jest.fn();
jest.mock('stripe', () => {
  return jest.fn().mockImplementation(() => ({
    paymentIntents: { create: mockPaymentIntentsCreate },
    webhooks: { constructEvent: mockConstructEvent },
  }));
});

const mockOrdersCreate = jest.fn();
jest.mock('razorpay', () => {
  return jest.fn().mockImplementation(() => ({
    orders: { create: mockOrdersCreate },
  }));
});

const crypto = require('crypto');
const request = require('supertest');
const app = require('../app');
const { User } = require('../models/User');
const { Payment } = require('../models/Payment');

const registerAndLogin = async () => {
  const payload = {
    name: 'Test User',
    email: `user${Date.now()}${Math.random()}@example.com`,
    password: 'StrongPass1',
  };
  await request(app).post('/api/v1/auth/register').send(payload);
  const user = await User.findOne({ email: payload.email });
  user.isEmailVerified = true;
  await user.save({ validateBeforeSave: false });

  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: payload.email, password: payload.password });

  return { user, token: loginRes.body.data.accessToken };
};

const createGroupWithTwoMembers = async () => {
  const admin = await registerAndLogin();
  const member = await registerAndLogin();

  const createRes = await request(app)
    .post('/api/v1/groups')
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ name: 'Payment Test Group' });
  const groupId = createRes.body.data.group._id;

  await request(app)
    .patch(`/api/v1/groups/${groupId}`)
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ settings: { requireApprovalToJoin: false } });

  const { Group } = require('../models/Group');
  const group = await Group.findById(groupId);
  await request(app).post(`/api/v1/groups/join/${group.inviteCode}`).set('Authorization', `Bearer ${member.token}`);

  return { admin, member, groupId };
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('Payment Module - Stripe', () => {
  it('creates a Stripe payment intent for a wallet recharge', async () => {
    mockPaymentIntentsCreate.mockResolvedValue({ id: 'pi_test_123', client_secret: 'pi_test_123_secret_abc' });

    const admin = await registerAndLogin();
    const createRes = await request(app)
      .post('/api/v1/groups')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Stripe Test Group' });
    const groupId = createRes.body.data.group._id;

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/payments/stripe/recharge-intent`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ amount: 50 });

    expect(res.status).toBe(201);
    expect(res.body.data.clientSecret).toBe('pi_test_123_secret_abc');
    expect(mockPaymentIntentsCreate).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 5000, currency: 'usd' })
    );

    const payment = await Payment.findById(res.body.data.paymentId);
    expect(payment.status).toBe('created');
    expect(payment.purpose).toBe('wallet_recharge');
  });

  it('credits the wallet once the Stripe webhook confirms success', async () => {
    mockPaymentIntentsCreate.mockResolvedValue({ id: 'pi_test_456', client_secret: 'secret_456' });

    const admin = await registerAndLogin();
    const createRes = await request(app)
      .post('/api/v1/groups')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Stripe Webhook Group' });
    const groupId = createRes.body.data.group._id;

    const intentRes = await request(app)
      .post(`/api/v1/groups/${groupId}/payments/stripe/recharge-intent`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ amount: 75 });
    expect(intentRes.status).toBe(201);

    // Simulate Stripe calling our webhook after the payment succeeds
    mockConstructEvent.mockReturnValue({
      type: 'payment_intent.succeeded',
      data: { object: { id: 'pi_test_456' } },
    });

    const webhookRes = await request(app)
      .post('/api/v1/webhooks/stripe')
      .set('Content-Type', 'application/json')
      .set('stripe-signature', 'fake-signature-since-constructEvent-is-mocked')
      .send(JSON.stringify({ type: 'payment_intent.succeeded' }));

    expect(webhookRes.status).toBe(200);

    const walletRes = await request(app)
      .get(`/api/v1/groups/${groupId}/wallet`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(walletRes.body.data.wallet.balance).toBe(75);
  });

  it('creates a settlement record once a Stripe settlement payment webhook succeeds', async () => {
    mockPaymentIntentsCreate.mockResolvedValue({ id: 'pi_settle_789', client_secret: 'secret_789' });

    const { admin, member, groupId } = await createGroupWithTwoMembers();

    const intentRes = await request(app)
      .post(`/api/v1/groups/${groupId}/payments/stripe/settlement-intent`)
      .set('Authorization', `Bearer ${member.token}`)
      .send({ payee: admin.user._id, amount: 25, note: 'Paying back dinner' });
    expect(intentRes.status).toBe(201);

    mockConstructEvent.mockReturnValue({
      type: 'payment_intent.succeeded',
      data: { object: { id: 'pi_settle_789' } },
    });

    await request(app)
      .post('/api/v1/webhooks/stripe')
      .set('Content-Type', 'application/json')
      .set('stripe-signature', 'fake-signature')
      .send(JSON.stringify({ type: 'payment_intent.succeeded' }));

    const settlementsRes = await request(app)
      .get(`/api/v1/groups/${groupId}/debts/settlements`)
      .set('Authorization', `Bearer ${admin.token}`);

    expect(settlementsRes.body.data.settlements).toHaveLength(1);
    expect(settlementsRes.body.data.settlements[0].amount).toBe(25);
  });

  it('does not credit the wallet twice for the same payment (idempotency)', async () => {
    mockPaymentIntentsCreate.mockResolvedValue({ id: 'pi_idempotent_1', client_secret: 'secret_1' });

    const admin = await registerAndLogin();
    const createRes = await request(app)
      .post('/api/v1/groups')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Idempotency Group' });
    const groupId = createRes.body.data.group._id;

    await request(app)
      .post(`/api/v1/groups/${groupId}/payments/stripe/recharge-intent`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ amount: 30 });

    mockConstructEvent.mockReturnValue({
      type: 'payment_intent.succeeded',
      data: { object: { id: 'pi_idempotent_1' } },
    });

    // Fire the same webhook event twice (Stripe explicitly recommends handling this)
    await request(app)
      .post('/api/v1/webhooks/stripe')
      .set('stripe-signature', 'sig')
      .send(JSON.stringify({ type: 'payment_intent.succeeded' }));
    await request(app)
      .post('/api/v1/webhooks/stripe')
      .set('stripe-signature', 'sig')
      .send(JSON.stringify({ type: 'payment_intent.succeeded' }));

    const walletRes = await request(app)
      .get(`/api/v1/groups/${groupId}/wallet`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(walletRes.body.data.wallet.balance).toBe(30); // not 60
  });
});

describe('Payment Module - Razorpay', () => {
  it('creates a Razorpay order for a wallet recharge', async () => {
    mockOrdersCreate.mockResolvedValue({ id: 'order_test_1', amount: 6000, currency: 'USD' });

    const admin = await registerAndLogin();
    const createRes = await request(app)
      .post('/api/v1/groups')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Razorpay Group' });
    const groupId = createRes.body.data.group._id;

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/payments/razorpay/recharge-order`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ amount: 60 });

    expect(res.status).toBe(201);
    expect(res.body.data.orderId).toBe('order_test_1');
  });

  it('verifies a valid Razorpay payment signature and credits the wallet', async () => {
    mockOrdersCreate.mockResolvedValue({ id: 'order_verify_1', amount: 4000, currency: 'USD' });

    const admin = await registerAndLogin();
    const createRes = await request(app)
      .post('/api/v1/groups')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Razorpay Verify Group' });
    const groupId = createRes.body.data.group._id;

    await request(app)
      .post(`/api/v1/groups/${groupId}/payments/razorpay/recharge-order`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ amount: 40 });

    const validSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update('order_verify_1|pay_verify_1')
      .digest('hex');

    const verifyRes = await request(app)
      .post(`/api/v1/groups/${groupId}/payments/razorpay/verify`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        razorpayOrderId: 'order_verify_1',
        razorpayPaymentId: 'pay_verify_1',
        razorpaySignature: validSignature,
      });

    expect(verifyRes.status).toBe(200);

    const walletRes = await request(app)
      .get(`/api/v1/groups/${groupId}/wallet`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(walletRes.body.data.wallet.balance).toBe(40);
  });

  it('rejects a Razorpay verification with an invalid signature and does not credit the wallet', async () => {
    mockOrdersCreate.mockResolvedValue({ id: 'order_bad_sig', amount: 2000, currency: 'USD' });

    const admin = await registerAndLogin();
    const createRes = await request(app)
      .post('/api/v1/groups')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Razorpay Bad Sig Group' });
    const groupId = createRes.body.data.group._id;

    await request(app)
      .post(`/api/v1/groups/${groupId}/payments/razorpay/recharge-order`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ amount: 20 });

    const verifyRes = await request(app)
      .post(`/api/v1/groups/${groupId}/payments/razorpay/verify`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        razorpayOrderId: 'order_bad_sig',
        razorpayPaymentId: 'pay_bad_sig',
        razorpaySignature: '0'.repeat(64),
      });

    expect(verifyRes.status).toBe(400);

    const walletRes = await request(app)
      .get(`/api/v1/groups/${groupId}/wallet`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(walletRes.body.data.wallet.balance).toBe(0);
  });
});
