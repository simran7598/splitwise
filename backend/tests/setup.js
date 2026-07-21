const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test_access_secret';
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test_refresh_secret';
process.env.JWT_ACCESS_EXPIRES_IN = '15m';
process.env.JWT_REFRESH_EXPIRES_IN = '30d';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.EMAIL_FROM = 'test@splitwise.com';
process.env.STRIPE_SECRET_KEY = 'sk_test_dummy_key_for_tests';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_dummy';
process.env.RAZORPAY_KEY_ID = 'rzp_test_dummy_id';
process.env.RAZORPAY_KEY_SECRET = 'rzp_test_dummy_secret';
process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_webhook_test_dummy';

let mongoServer;

// Prevent real emails from being sent during tests
jest.mock('../utils/emailService', () => ({
  sendEmail: jest.fn().mockResolvedValue({}),
  sendOtpEmail: jest.fn().mockResolvedValue({}),
  sendResetPasswordEmail: jest.fn().mockResolvedValue({}),
  sendWelcomeEmail: jest.fn().mockResolvedValue({}),
}));

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
});

afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});
