import api from './apiClient';

export const analyticsApi = {
  getDashboard: (groupId) => api.get(`/groups/${groupId}/analytics/dashboard`),
  getSpendOverTime: (groupId, granularity = 'monthly') =>
    api.get(`/groups/${groupId}/analytics/spend-over-time`, { params: { granularity } }),
  getCategoryBreakdown: (groupId) => api.get(`/groups/${groupId}/analytics/categories`),
  getMonthlyTrends: (groupId) => api.get(`/groups/${groupId}/analytics/trends`),
  getBudgetRecommendations: (groupId) => api.get(`/groups/${groupId}/analytics/budget-recommendations`),
};
