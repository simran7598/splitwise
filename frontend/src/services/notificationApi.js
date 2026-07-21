import api from './apiClient';

export const notificationApi = {
  list: (params = {}) => api.get('/notifications', { params }),
  markAsRead: (notificationId) => api.patch(`/notifications/${notificationId}/read`),
  markAllAsRead: () => api.patch('/notifications/read-all'),
  remove: (notificationId) => api.delete(`/notifications/${notificationId}`),
  registerDevice: (token) => api.post('/notifications/devices', { token }),
  unregisterDevice: (token) => api.delete('/notifications/devices', { data: { token } }),
  updatePreferences: (payload) => api.patch('/notifications/preferences', payload),
};
