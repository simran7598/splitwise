const authService = require('../services/authService');
const catchAsync = require('../utils/catchAsync');
const ApiResponse = require('../utils/ApiResponse');

const REFRESH_COOKIE_NAME = 'refreshToken';
const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
  path: '/api/v1/auth',
};

const getMeta = (req) => ({
  userAgent: req.headers['user-agent'] || '',
  ip: req.ip,
});

const register = catchAsync(async (req, res) => {
  const { name, email, password } = req.body;
  const user = await authService.register({ name, email, password });
  return new ApiResponse(201, { user }, 'Registration successful. Please check your email for the OTP.').send(res);
});

const verifyEmail = catchAsync(async (req, res) => {
  const { email, otp } = req.body;
  const user = await authService.verifyEmail({ email, otp });
  return new ApiResponse(200, { user }, 'Email verified successfully').send(res);
});

const resendOtp = catchAsync(async (req, res) => {
  const { email } = req.body;
  const result = await authService.resendOtp(email);
  return new ApiResponse(200, null, result.message).send(res);
});

const login = catchAsync(async (req, res) => {
  const { email, password } = req.body;
  const { user, accessToken, refreshToken } = await authService.login({ email, password }, getMeta(req));
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, REFRESH_COOKIE_OPTIONS);
  return new ApiResponse(200, { user, accessToken }, 'Login successful').send(res);
});

const googleLogin = catchAsync(async (req, res) => {
  const { idToken } = req.body;
  const { user, accessToken, refreshToken } = await authService.googleLogin(idToken, getMeta(req));
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, REFRESH_COOKIE_OPTIONS);
  return new ApiResponse(200, { user, accessToken }, 'Google login successful').send(res);
});

const refreshToken = catchAsync(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME] || req.body.refreshToken;
  const tokens = await authService.refreshTokens(token);
  res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, REFRESH_COOKIE_OPTIONS);
  return new ApiResponse(200, { accessToken: tokens.accessToken }, 'Token refreshed successfully').send(res);
});

const logout = catchAsync(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME] || req.body.refreshToken;
  await authService.logout(req.user.id, token);
  res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
  return new ApiResponse(200, null, 'Logged out successfully').send(res);
});

const forgotPassword = catchAsync(async (req, res) => {
  const { email } = req.body;
  const result = await authService.forgotPassword(email);
  return new ApiResponse(200, null, result.message).send(res);
});

const resetPassword = catchAsync(async (req, res) => {
  const { token, password } = req.body;
  const result = await authService.resetPassword({ token, password });
  return new ApiResponse(200, null, result.message).send(res);
});

const changePassword = catchAsync(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const result = await authService.changePassword(req.user.id, { currentPassword, newPassword });
  res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
  return new ApiResponse(200, null, result.message).send(res);
});

const getMe = catchAsync(async (req, res) => {
  const user = await authService.getMe(req.user.id);
  return new ApiResponse(200, { user }, 'User fetched successfully').send(res);
});

const deleteAccount = catchAsync(async (req, res) => {
  const result = await authService.deleteAccount(req.user.id);
  res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
  return new ApiResponse(200, null, result.message).send(res);
});

module.exports = {
  register,
  verifyEmail,
  resendOtp,
  login,
  googleLogin,
  refreshToken,
  logout,
  forgotPassword,
  resetPassword,
  changePassword,
  getMe,
  deleteAccount,
};
