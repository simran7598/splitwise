import api from './apiClient';

export const authApi = {
  register: (payload) => api.post('/auth/register', payload),
  verifyEmail: (payload) => api.post('/auth/verify-email', payload),
  resendOtp: (payload) => api.post('/auth/resend-otp', payload),
  login: (payload) => api.post('/auth/login', payload),
  googleLogin: (idToken) => api.post('/auth/google', { idToken }),
  logout: () => api.post('/auth/logout'),
  forgotPassword: (payload) => api.post('/auth/forgot-password', payload),
  resetPassword: (payload) => api.post('/auth/reset-password', payload),
  changePassword: (payload) => api.post('/auth/change-password', payload),
  getMe: () => api.get('/auth/me'),
  deleteAccount: () => api.delete('/auth/me'),
};
