import api from './apiClient';

export const expenseApi = {
  createExpense: (groupId, payload) => api.post(`/groups/${groupId}/expenses`, payload),
  listExpenses: (groupId, params = {}) => api.get(`/groups/${groupId}/expenses`, { params }),
  getExpense: (groupId, expenseId) => api.get(`/groups/${groupId}/expenses/${expenseId}`),
  updateExpense: (groupId, expenseId, payload) => api.patch(`/groups/${groupId}/expenses/${expenseId}`, payload),
  deleteExpense: (groupId, expenseId) => api.delete(`/groups/${groupId}/expenses/${expenseId}`),
  getExpenseHistory: (groupId, expenseId) => api.get(`/groups/${groupId}/expenses/${expenseId}/history`),
  addComment: (groupId, expenseId, text) => api.post(`/groups/${groupId}/expenses/${expenseId}/comments`, { text }),
  getGroupBalances: (groupId) => api.get(`/groups/${groupId}/expenses/balances`),
};
