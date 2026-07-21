const request = require('supertest');
const app = require('../app');
const { User } = require('../models/User');
const { hashToken } = require('../utils/tokenUtils');

const validUser = {
  name: 'Jane Doe',
  email: 'jane@example.com',
  password: 'StrongPass1',
};

describe('Auth Module', () => {
  describe('POST /api/v1/auth/register', () => {
    it('registers a new user and returns 201', async () => {
      const res = await request(app).post('/api/v1/auth/register').send(validUser);
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe(validUser.email);
      expect(res.body.data.user.password).toBeUndefined();
    });

    it('rejects duplicate email registration', async () => {
      await request(app).post('/api/v1/auth/register').send(validUser);
      const res = await request(app).post('/api/v1/auth/register').send(validUser);
      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it('rejects weak passwords', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({ ...validUser, email: 'weak@example.com', password: 'weak' });
      expect(res.status).toBe(400);
      expect(res.body.errors).toBeDefined();
    });
  });

  describe('POST /api/v1/auth/verify-email', () => {
    it('verifies email with correct OTP', async () => {
      await request(app).post('/api/v1/auth/register').send(validUser);
      const user = await User.findOne({ email: validUser.email }).select('+emailOtp');
      // We can't know the raw OTP (it's hashed), so simulate by setting a known OTP directly
      const knownOtp = '123456';
      user.emailOtp = hashToken(knownOtp);
      user.emailOtpExpires = new Date(Date.now() + 10 * 60 * 1000);
      await user.save({ validateBeforeSave: false });

      const res = await request(app)
        .post('/api/v1/auth/verify-email')
        .send({ email: validUser.email, otp: knownOtp });

      expect(res.status).toBe(200);
      expect(res.body.data.user.isEmailVerified).toBe(true);
    });

    it('rejects incorrect OTP', async () => {
      await request(app).post('/api/v1/auth/register').send(validUser);
      const res = await request(app)
        .post('/api/v1/auth/verify-email')
        .send({ email: validUser.email, otp: '000000' });
      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/v1/auth/login', () => {
    const setupVerifiedUser = async () => {
      await request(app).post('/api/v1/auth/register').send(validUser);
      const user = await User.findOne({ email: validUser.email });
      user.isEmailVerified = true;
      await user.save({ validateBeforeSave: false });
      return user;
    };

    it('logs in a verified user and returns access token + refresh cookie', async () => {
      await setupVerifiedUser();
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: validUser.email, password: validUser.password });

      expect(res.status).toBe(200);
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.headers['set-cookie']).toBeDefined();
    });

    it('rejects login for unverified email', async () => {
      await request(app).post('/api/v1/auth/register').send(validUser);
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: validUser.email, password: validUser.password });
      expect(res.status).toBe(403);
    });

    it('rejects incorrect password', async () => {
      await setupVerifiedUser();
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: validUser.email, password: 'WrongPass1' });
      expect(res.status).toBe(401);
    });

    it('locks account after 5 failed login attempts', async () => {
      await setupVerifiedUser();
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/api/v1/auth/login')
          .send({ email: validUser.email, password: 'WrongPass1' });
      }
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: validUser.email, password: validUser.password });
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/locked/i);
    });
  });

  describe('GET /api/v1/auth/me', () => {
    it('rejects unauthenticated request', async () => {
      const res = await request(app).get('/api/v1/auth/me');
      expect(res.status).toBe(401);
    });

    it('returns current user when authenticated', async () => {
      await request(app).post('/api/v1/auth/register').send(validUser);
      const user = await User.findOne({ email: validUser.email });
      user.isEmailVerified = true;
      await user.save({ validateBeforeSave: false });

      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: validUser.email, password: validUser.password });

      const token = loginRes.body.data.accessToken;

      const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.data.user.email).toBe(validUser.email);
    });
  });

  describe('POST /api/v1/auth/forgot-password', () => {
    it('always returns generic success message (anti user-enumeration)', async () => {
      const res = await request(app)
        .post('/api/v1/auth/forgot-password')
        .send({ email: 'doesnotexist@example.com' });
      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/if that email exists/i);
    });
  });
});
