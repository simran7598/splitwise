import api from './apiClient';

export const debtApi = {
  getSimplifiedDebts: (groupId) => api.get(`/groups/${groupId}/debts/simplified`),
  listSettlements: (groupId) => api.get(`/groups/${groupId}/debts/settlements`),
  recordSettlement: (groupId, payload) => api.post(`/groups/${groupId}/debts/settlements`, payload),
};
