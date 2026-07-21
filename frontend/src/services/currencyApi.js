import api from './apiClient';

export const currencyApi = {
  getSupported: () => api.get('/currency/supported'),
  getRates: (base = 'USD') => api.get('/currency/rates', { params: { base } }),
  convert: (amount, from, to) => api.get('/currency/convert', { params: { amount, from, to } }),
};
