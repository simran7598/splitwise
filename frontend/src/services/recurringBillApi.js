import api from './apiClient';

export const recurringBillApi = {
  create: (groupId, payload) => api.post(`/groups/${groupId}/recurring-bills`, payload),
  list: (groupId, includeInactive = false) =>
    api.get(`/groups/${groupId}/recurring-bills`, { params: { includeInactive } }),
  get: (groupId, billId) => api.get(`/groups/${groupId}/recurring-bills/${billId}`),
  update: (groupId, billId, payload) => api.patch(`/groups/${groupId}/recurring-bills/${billId}`, payload),
  remove: (groupId, billId) => api.delete(`/groups/${groupId}/recurring-bills/${billId}`),
  setStatus: (groupId, billId, isActive) =>
    api.patch(`/groups/${groupId}/recurring-bills/${billId}/status`, { isActive }),
  generateNow: (groupId, billId) => api.post(`/groups/${groupId}/recurring-bills/${billId}/generate-now`),
};
