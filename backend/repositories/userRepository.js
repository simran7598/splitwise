const { User } = require('../models/User');

class UserRepository {
  async create(data) {
    return User.create(data);
  }

  async findById(id, withSensitive = false) {
    const query = User.findById(id);
    if (withSensitive) {
      query.select('+password +refreshTokens.token +emailOtp +emailOtpExpires +passwordResetToken +passwordResetExpires +passwordChangedAt');
    }
    return query;
  }

  async findByEmail(email, withSensitive = false) {
    const query = User.findOne({ email: email.toLowerCase() });
    if (withSensitive) {
      query.select('+password +refreshTokens.token +emailOtp +emailOtpExpires +passwordResetToken +passwordResetExpires +passwordChangedAt');
    }
    return query;
  }

  async findByGoogleId(googleId) {
    return User.findOne({ googleId });
  }

  async findByResetToken(hashedToken) {
    return User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() },
    }).select('+password +passwordResetToken +passwordResetExpires');
  }

  async updateById(id, update) {
    return User.findByIdAndUpdate(id, update, { new: true, runValidators: true });
  }

  async addRefreshToken(userId, tokenData) {
    return User.findByIdAndUpdate(
      userId,
      { $push: { refreshTokens: tokenData } },
      { new: true }
    );
  }

  async removeRefreshToken(userId, token) {
    return User.findByIdAndUpdate(
      userId,
      { $pull: { refreshTokens: { token } } },
      { new: true }
    );
  }

  async clearAllRefreshTokens(userId) {
    return User.findByIdAndUpdate(userId, { $set: { refreshTokens: [] } }, { new: true });
  }

  async findByRefreshToken(token) {
    return User.findOne({ 'refreshTokens.token': token }).select('+refreshTokens.token');
  }

  async countAll(filter = {}) {
    return User.countDocuments(filter);
  }

  async findAllPaginated({ filter = {}, page = 1, limit = 20, sort = '-createdAt' }) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      User.find(filter).sort(sort).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);
    return { items, total, page: Number(page), limit: Number(limit) };
  }

  async deleteById(id) {
    return User.findByIdAndDelete(id);
  }
}

module.exports = new UserRepository();
