const { verifyAccessToken } = require('../utils/tokenUtils');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const { User } = require('../models/User');

/**
 * Verifies the JWT access token from the Authorization header
 * and attaches the authenticated user to req.user.
 */
const authenticate = catchAsync(async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw ApiError.unauthorized('Authentication required. Please log in.');
  }

  const token = authHeader.split(' ')[1];

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw ApiError.unauthorized('Access token expired');
    }
    throw ApiError.unauthorized('Invalid access token');
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw ApiError.unauthorized('User belonging to this token no longer exists');
  }

  if (user.isBlocked) {
    throw ApiError.forbidden('Your account has been blocked. Contact support.');
  }

  if (user.changedPasswordAfter(decoded.iat)) {
    throw ApiError.unauthorized('Password was changed recently. Please log in again.');
  }

  req.user = {
    id: user._id.toString(),
    role: user.role,
    email: user.email,
    name: user.name,
  };

  next();
});

/**
 * Optional authentication - attaches req.user if a valid token is present,
 * but does not throw if missing/invalid. Useful for public endpoints with
 * personalized behavior when logged in.
 */
const optionalAuthenticate = catchAsync(async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return next();

  try {
    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessToken(token);
    const user = await User.findById(decoded.sub);
    if (user && !user.isBlocked) {
      req.user = { id: user._id.toString(), role: user.role, email: user.email, name: user.name };
    }
  } catch (err) {
    // Silently ignore - this is optional auth
  }

  next();
});

module.exports = { authenticate, optionalAuthenticate };
