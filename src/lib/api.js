const API_ROOT = import.meta.env.VITE_API_URL || '/api';
const MARKETPLACE_ROOT = `${API_ROOT}/marketplace`;

function authHeaders() {
  const token = window.localStorage.getItem('hospitra_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const response = await fetch(path.startsWith('/api') ? path : `${MARKETPLACE_ROOT}${path}`, {
    ...options,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...authHeaders(),
      ...(options.headers || {}),
    },
    body: isFormData || typeof options.body === 'string' ? options.body : options.body ? JSON.stringify(options.body) : undefined,
  });

  const payload = await response.json().catch(() => ({
    success: false,
    message: 'Invalid server response.',
  }));

  if (!response.ok || payload.success === false) {
    const error = new Error(payload.message || 'Request failed.');
    error.payload = payload;
    error.status = response.status;
    throw error;
  }

  return payload.data ?? payload;
}

export const api = {
  getCatalog: () => request('/catalog'),
  searchMarketplace: (params = {}) => request(`/search?${new URLSearchParams(Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')).toString()}`),
  getProvider: (id) => request(`/providers/${id}`),
  getServices: () => request('/services'),

  sendOtp: (body) => request('/auth/send-otp', { method: 'POST', body }),
  verifyOtp: (body) => request('/auth/verify-otp', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  register: (body) => request('/auth/register', { method: 'POST', body }),
  me: () => request('/auth/me'),
  logout: () => request('/auth/logout', { method: 'POST' }),

  createBooking: (body) => request('/bookings', { method: 'POST', body }),
  cancelBooking: (id) => request(`/bookings/${id}/cancel`, { method: 'PATCH' }),

  getUserDashboard: () => request('/user/dashboard'),
  updateUserProfile: (body) => request('/user/profile', { method: 'PATCH', body }),

  getProviderDashboard: () => request('/provider/dashboard'),
  updateProviderProfile: (body) => request('/provider/profile', { method: 'PATCH', body }),
  addProviderService: (body) => request('/provider/services', { method: 'POST', body }),
  updateProviderService: (id, body) => request(`/provider/services/${id}`, { method: 'PATCH', body }),
  updateProviderBookingStatus: (id, status) => request(`/provider/bookings/${id}/status`, { method: 'PATCH', body: { status } }),
  uploadProviderReport: (body) => request('/provider/reports', { method: 'POST', body }),
  buyPromotion: (body) => request('/provider/promotions', { method: 'POST', body }),

  createPartnerLead: (body) => request('/partner-leads', { method: 'POST', body }),
  createCorporateRequest: (body) => request('/corporate/requests', { method: 'POST', body }),
  getCorporateDashboard: () => request('/corporate/dashboard'),
  addCorporateEmployee: (body) => request('/corporate/employees', { method: 'POST', body }),

  createEmergencyRequest: (body) => request('/emergency/request', { method: 'POST', body }),

  getAdminDashboard: () => request('/admin/dashboard'),
  updateProviderStatus: (id, status) => request(`/admin/providers/${id}/status`, { method: 'PATCH', body: { status } }),

  submitContact: (body) => request('/api/contact', { method: 'POST', body }),

  // Ratings & reviews
  rateBooking: (id, body) => request(`/bookings/${id}/rate`, { method: 'POST', body }),
  getProviderReviews: (id) => request(`/providers/${id}/reviews`),

  // Reminders, records, invoices
  getReminders: () => request('/user/reminders'),
  getHealthRecords: () => request('/user/health-records'),
  getInvoices: () => request('/user/invoices'),
  getInvoice: (bookingId) => request(`/user/invoices/${bookingId}`),

  // Provider settlements
  getProviderSettlements: () => request('/provider/settlements'),

  // Compare + notifications
  compareProviders: (ids) => request(`/compare?ids=${encodeURIComponent(ids.join(','))}`),
  getNotifications: () => request('/notifications'),
  markNotificationRead: (id) => request(`/notifications/${id}/read`, { method: 'PATCH' }),

  // Corporate bulk + share
  bulkAddEmployees: (body) => request('/corporate/employees/bulk', { method: 'POST', body }),
  shareEmployeeInvites: (body) => request('/corporate/employees/share', { method: 'POST', body }),

  // Media uploads (provider)
  uploadProviderMedia: (formData) => request('/provider/upload', { method: 'POST', body: formData }),
  deleteProviderMedia: (assetId) => request(`/provider/upload/${assetId}`, { method: 'DELETE' }),

  // Disputes
  fileDispute: (body) => request('/disputes', { method: 'POST', body }),
  getMyDisputes: () => request('/user/disputes'),
  getAdminDisputes: () => request('/admin/disputes'),
  updateDispute: (id, body) => request(`/admin/disputes/${id}`, { method: 'PATCH', body }),

  // Subscriptions
  getSubscriptionPlans: (role) => request(`/subscriptions/plans${role ? `?role=${role}` : ''}`),
  subscribe: (body) => request('/subscriptions/subscribe', { method: 'POST', body }),
  getMySubscriptions: () => request('/subscriptions/me'),
  cancelSubscription: (id, immediate = false) => request(`/subscriptions/${id}/cancel`, { method: 'PATCH', body: { immediate } }),

  // Health camps
  requestHealthCamp: (body) => request('/corporate/camps', { method: 'POST', body }),
  getHealthCamps: () => request('/corporate/camps'),
  updateHealthCamp: (id, body) => request(`/admin/camps/${id}`, { method: 'PATCH', body }),

  // Admin review moderation
  getAdminReviews: () => request('/admin/reviews'),
  hideReview: (id, reason) => request(`/admin/reviews/${id}/hide`, { method: 'PATCH', body: { reason } }),
  restoreReview: (id) => request(`/admin/reviews/${id}/restore`, { method: 'PATCH' }),
  deleteReview: (id) => request(`/admin/reviews/${id}`, { method: 'DELETE' }),

  // Ads / Promotions
  getAdPlacements: () => request('/ads/placements'),
  createAd: (formData) => request('/provider/ads', { method: 'POST', body: formData }),
  getProviderAds: () => request('/provider/ads'),
  cancelAd: (id) => request(`/provider/ads/${id}/cancel`, { method: 'PATCH' }),
  getActiveAds: (params = {}) => request(`/ads/active?${new URLSearchParams(params).toString()}`),
  trackAdClick: (id) => request(`/ads/${id}/click`, { method: 'POST' }),
  getAdminAds: () => request('/admin/ads'),
};
