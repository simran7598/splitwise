const { OAuth2Client } = require('google-auth-library');
const userRepository = require('../repositories/userRepository');
const ApiError = require('../utils/ApiError');
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  generateRandomTokenPair,
  generateOtp,
  hashToken,
} = require('../utils/tokenUtils');
const { sendOtpEmail, sendResetPasswordEmail, sendWelcomeEmail } = require('../utils/emailService');
const logger = require('../utils/logger');

const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const RESET_TOKEN_EXPIRY_MS = 15 * 60 * 1000; // 15 minutes
const MAX_REFRESH_SESSIONS = 5;

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

class AuthService {
  buildTokenPayload(user) {
    return { sub: user._id.toString(), role: user.role, email: user.email };
  }

  async issueTokenPair(user, meta = {}) {
    const payload = this.buildTokenPayload(user);
    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    let existingUser = await userRepository.findById(user._id, true);
    if (existingUser.refreshTokens.length >= MAX_REFRESH_SESSIONS) {
      // Drop oldest session to cap concurrent sessions
      existingUser.refreshTokens.shift();
      await existingUser.save({ validateBeforeSave: false });
    }

    await userRepository.addRefreshToken(user._id, {
      token: refreshToken,
      userAgent: meta.userAgent || '',
      ip: meta.ip || '',
    });

    return { accessToken, refreshToken };
  }

  async register({ name, email, password }) {
    const existing = await userRepository.findByEmail(email);
    if (existing) {
      throw ApiError.conflict('An account with this email already exists');
    }

    const otp = generateOtp(6);

    const user = await userRepository.create({
      name,
      email,
      password,
      emailOtp: hashToken(otp),
      emailOtpExpires: new Date(Date.now() + OTP_EXPIRY_MS),
    });

    try {
      await sendOtpEmail(user.email, otp, user.name);
    } catch (err) {
      logger.error(`OTP email failed for ${user.email}: ${err.message}`);
    }

    return user.toSafeObject();
  }

  async verifyEmail({ email, otp }) {
    const user = await userRepository.findByEmail(email, true);
    if (!user) throw ApiError.notFound('User not found');
    if (user.isEmailVerified) throw ApiError.badRequest('Email is already verified');

    if (!user.emailOtp || !user.emailOtpExpires || user.emailOtpExpires < Date.now()) {
      throw ApiError.badRequest('OTP has expired. Please request a new one.');
    }

    if (hashToken(otp) !== user.emailOtp) {
      throw ApiError.badRequest('Invalid OTP');
    }

    user.isEmailVerified = true;
    user.emailOtp = undefined;
    user.emailOtpExpires = undefined;
    await user.save({ validateBeforeSave: false });

    try {
      await sendWelcomeEmail(user.email, user.name);
    } catch (err) {
      logger.error(`Welcome email failed for ${user.email}: ${err.message}`);
    }

    return user.toSafeObject();
  }

  async resendOtp(email) {
    const user = await userRepository.findByEmail(email, true);
    if (!user) throw ApiError.notFound('User not found');
    if (user.isEmailVerified) throw ApiError.badRequest('Email is already verified');

    const otp = generateOtp(6);
    user.emailOtp = hashToken(otp);
    user.emailOtpExpires = new Date(Date.now() + OTP_EXPIRY_MS);
    await user.save({ validateBeforeSave: false });

    await sendOtpEmail(user.email, otp, user.name);
    return { message: 'OTP sent successfully' };
  }

  async login({ email, password }, meta = {}) {
    const user = await userRepository.findByEmail(email, true);
    if (!user) throw ApiError.unauthorized('Invalid email or password');

    if (user.isBlocked) throw ApiError.forbidden('Your account has been blocked. Contact support.');

    if (user.isLocked) {
      throw ApiError.forbidden('Account temporarily locked due to multiple failed login attempts. Try again later.');
    }

    if (!user.password) {
      throw ApiError.badRequest('This account uses Google Sign-In. Please log in with Google.');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      await user.incrementFailedLogin();
      throw ApiError.unauthorized('Invalid email or password');
    }

    if (!user.isEmailVerified) {
      throw ApiError.forbidden('Please verify your email before logging in');
    }

    await user.resetFailedLogin();

    const tokens = await this.issueTokenPair(user, meta);
    return { user: user.toSafeObject(), ...tokens };
  }

  async googleLogin(idToken, meta = {}) {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.email) {
      throw ApiError.unauthorized('Invalid Google token');
    }

    let user = await userRepository.findByGoogleId(payload.sub);

    if (!user) {
      user = await userRepository.findByEmail(payload.email);
      if (user) {
        user.googleId = payload.sub;
        user.isEmailVerified = true;
        if (payload.picture && !user.avatar?.url) {
          user.avatar = { url: payload.picture, publicId: '' };
        }
        await user.save({ validateBeforeSave: false });
      } else {
        user = await userRepository.create({
          name: payload.name || payload.email.split('@')[0],
          email: payload.email,
          googleId: payload.sub,
          isEmailVerified: true,
          avatar: { url: payload.picture || '', publicId: '' },
        });
      }
    }

    if (user.isBlocked) throw ApiError.forbidden('Your account has been blocked. Contact support.');

    const tokens = await this.issueTokenPair(user, meta);
    return { user: user.toSafeObject(), ...tokens };
  }

  async refreshTokens(oldRefreshToken) {
    if (!oldRefreshToken) throw ApiError.unauthorized('Refresh token missing');

    let decoded;
    try {
      decoded = verifyRefreshToken(oldRefreshToken);
    } catch (err) {
      throw ApiError.unauthorized('Invalid or expired refresh token');
    }

    const user = await userRepository.findByRefreshToken(oldRefreshToken);
    if (!user || user._id.toString() !== decoded.sub) {
      throw ApiError.unauthorized('Refresh token not recognized. Please log in again.');
    }

    if (user.changedPasswordAfter(decoded.iat)) {
      throw ApiError.unauthorized('Password was changed recently. Please log in again.');
    }

    // Rotate: remove the old token, issue a new pair
    await userRepository.removeRefreshToken(user._id, oldRefreshToken);
    const tokens = await this.issueTokenPair(user);
    return tokens;
  }

  async logout(userId, refreshToken) {
    if (refreshToken) {
      await userRepository.removeRefreshToken(userId, refreshToken);
    } else {
      await userRepository.clearAllRefreshTokens(userId);
    }
    return { message: 'Logged out successfully' };
  }

  async forgotPassword(email) {
    const user = await userRepository.findByEmail(email);
    // Always respond generically to prevent user enumeration, but only send email if user exists
    if (!user) return { message: 'If that email exists, a reset link has been sent' };

    const { rawToken, hashedToken } = generateRandomTokenPair();
    user.passwordResetToken = hashedToken;
    user.passwordResetExpires = new Date(Date.now() + RESET_TOKEN_EXPIRY_MS);
    await user.save({ validateBeforeSave: false });

    const resetUrl = `${process.env.CLIENT_URL}/reset-password?token=${rawToken}`;
    try {
      await sendResetPasswordEmail(user.email, resetUrl, user.name);
    } catch (err) {
      logger.error(`Reset email failed for ${user.email}: ${err.message}`);
    }

    return { message: 'If that email exists, a reset link has been sent' };
  }

  async resetPassword({ token, password }) {
    const hashedToken = hashToken(token);
    const user = await userRepository.findByResetToken(hashedToken);
    if (!user) throw ApiError.badRequest('Reset token is invalid or has expired');

    user.password = password;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    await userRepository.clearAllRefreshTokens(user._id);

    return { message: 'Password reset successfully. Please log in with your new password.' };
  }

  async changePassword(userId, { currentPassword, newPassword }) {
    const user = await userRepository.findById(userId, true);
    if (!user) throw ApiError.notFound('User not found');

    if (!user.password) {
      throw ApiError.badRequest('This account uses Google Sign-In and has no password set');
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) throw ApiError.unauthorized('Current password is incorrect');

    user.password = newPassword;
    await user.save();
    await userRepository.clearAllRefreshTokens(user._id);

    return { message: 'Password changed successfully. Please log in again.' };
  }

  async getMe(userId) {
    const user = await userRepository.findById(userId);
    if (!user) throw ApiError.notFound('User not found');
    return user.toSafeObject();
  }

  async deleteAccount(userId) {
    await userRepository.deleteById(userId);
    return { message: 'Account deleted successfully' };
  }
}

module.exports = new AuthService();
