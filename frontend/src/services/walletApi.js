import api from './apiClient';

export const walletApi = {
  getWallet: (groupId) => api.get(`/groups/${groupId}/wallet`),
  listTransactions: (groupId, params = {}) => api.get(`/groups/${groupId}/wallet/transactions`, { params }),
  manualRecharge: (groupId, payload) => api.post(`/groups/${groupId}/wallet/recharge`, payload),
  withdraw: (groupId, payload) => api.post(`/groups/${groupId}/wallet/withdraw`, payload),
};
