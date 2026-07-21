import api from './apiClient';

export const adminApi = {
  listUsers: (params = {}) => api.get('/admin/users', { params }),
  getUser: (userId) => api.get(`/admin/users/${userId}`),
  blockUser: (userId, reason) => api.patch(`/admin/users/${userId}/block`, { reason }),
  unblockUser: (userId) => api.patch(`/admin/users/${userId}/unblock`),
  changeUserRole: (userId, role) => api.patch(`/admin/users/${userId}/role`, { role }),
  deleteUser: (userId) => api.delete(`/admin/users/${userId}`),

  listGroups: (params = {}) => api.get('/admin/groups', { params }),
  getGroup: (groupId) => api.get(`/admin/groups/${groupId}`),
  suspendGroup: (groupId, reason) => api.patch(`/admin/groups/${groupId}/suspend`, { reason }),
  unsuspendGroup: (groupId) => api.patch(`/admin/groups/${groupId}/unsuspend`),
  deleteGroup: (groupId) => api.delete(`/admin/groups/${groupId}`),

  getAnalytics: () => api.get('/admin/analytics'),
  listPayments: (params = {}) => api.get('/admin/payments', { params }),

  submitReport: (payload) => api.post('/admin/reports', payload),
  listReports: (params = {}) => api.get('/admin/reports', { params }),
  resolveReport: (reportId, resolutionNote) => api.patch(`/admin/reports/${reportId}/resolve`, { resolutionNote }),
  dismissReport: (reportId, resolutionNote) => api.patch(`/admin/reports/${reportId}/dismiss`, { resolutionNote }),

  listActivityLog: (params = {}) => api.get('/admin/activity-log', { params }),

  getSettings: () => api.get('/admin/settings'),
  updateSetting: (key, value) => api.patch(`/admin/settings/${key}`, { value }),
};
