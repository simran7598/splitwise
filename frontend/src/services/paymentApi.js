import api from './apiClient';

export const paymentApi = {
  createStripeRechargeIntent: (groupId, amount) =>
    api.post(`/groups/${groupId}/payments/stripe/recharge-intent`, { amount }),
  createStripeSettlementIntent: (groupId, payload) =>
    api.post(`/groups/${groupId}/payments/stripe/settlement-intent`, payload),
  createRazorpayRechargeOrder: (groupId, amount) =>
    api.post(`/groups/${groupId}/payments/razorpay/recharge-order`, { amount }),
  createRazorpaySettlementOrder: (groupId, payload) =>
    api.post(`/groups/${groupId}/payments/razorpay/settlement-order`, payload),
  verifyRazorpayPayment: (groupId, payload) => api.post(`/groups/${groupId}/payments/razorpay/verify`, payload),
  listPayments: (groupId) => api.get(`/groups/${groupId}/payments`),
};
