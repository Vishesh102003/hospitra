const API_ROOT = import.meta.env.VITE_API_URL || '/api';
const MARKETPLACE_ROOT = `${API_ROOT}/marketplace`;

function authHeaders() {
  const token = window.localStorage.getItem('hospitra_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// ─────────────────────────────────────────────────────────────────────────
// Error mapping — translate server / network failures into friendly text.
// Server responses already carry a `message` field; we override only for
// generic failure modes (offline, CORS, 5xx, server-down).
// ─────────────────────────────────────────────────────────────────────────
export class ApiError extends Error {
  constructor({ message, status, code, payload } = {}) {
    super(message || 'Something went wrong. Please try again.');
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.payload = payload;
  }
}

function friendlyByStatus(status, fallback) {
  if (status === 0) return "Can't reach Hospitra right now. Check your connection and try again.";
  if (status === 400) return fallback || 'Some details look incorrect. Please check and try again.';
  if (status === 401) return 'Please sign in to continue.';
  if (status === 403) return "You don't have access to this action.";
  if (status === 404) return fallback || "We couldn't find what you were looking for.";
  if (status === 409) return fallback || 'This already exists. Please try a different one.';
  if (status === 413) return 'That file is too large. Please use one under 25 MB.';
  if (status === 415) return 'That file type is not supported.';
  if (status === 429) return 'Too many attempts. Please wait a moment before trying again.';
  if (status === 502 || status === 503 || status === 504) return "Hospitra service is briefly unavailable. We're already on it — try again in a minute.";
  if (status >= 500) return 'Hospitra hit an unexpected issue. Our team has been notified.';
  return fallback || 'Something went wrong. Please try again.';
}

// Single in-flight refresh promise so concurrent 401s don't fire N refreshes.
let refreshInFlight = null;
function clearStoredSession() {
  window.localStorage.removeItem('hospitra_token');
  window.localStorage.removeItem('hospitra_refresh');
  window.localStorage.removeItem('hospitra_user');
}

async function tryRefresh() {
  const refresh = window.localStorage.getItem('hospitra_refresh');
  if (!refresh) {
    clearStoredSession();
    return null;
  }
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = fetch(`${MARKETPLACE_ROOT}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: refresh }),
  })
    .then((r) => r.json().catch(() => ({})))
    .then((payload) => {
      if (!payload?.success || !payload.data?.token) throw new Error('refresh failed');
      window.localStorage.setItem('hospitra_token', payload.data.token);
      if (payload.data.refreshToken) window.localStorage.setItem('hospitra_refresh', payload.data.refreshToken);
      if (payload.data.user) window.localStorage.setItem('hospitra_user', JSON.stringify(payload.data.user));
      return payload.data.token;
    })
    .catch(() => {
      clearStoredSession();
      return null;
    })
    .finally(() => { refreshInFlight = null; });
  return refreshInFlight;
}

async function rawFetch(path, options) {
  const isFormData = options.body instanceof FormData;
  return fetch(path.startsWith('/api') ? path : `${MARKETPLACE_ROOT}${path}`, {
    ...options,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...authHeaders(),
      ...(options.headers || {}),
    },
    body: isFormData || typeof options.body === 'string' ? options.body : options.body ? JSON.stringify(options.body) : undefined,
  });
}

async function request(path, options = {}) {
  let response;
  try {
    response = await rawFetch(path, options);
  } catch (err) {
    // Pure network failure (DNS, offline, CORS preflight, server down).
    throw new ApiError({ status: 0, code: 'network', message: friendlyByStatus(0) });
  }

  // Transparent refresh on 401 — try once, then retry the request.
  if (response.status === 401 && !path.startsWith('/auth/')) {
    const newToken = await tryRefresh();
    if (newToken) {
      try { response = await rawFetch(path, options); }
      catch { throw new ApiError({ status: 0, code: 'network', message: friendlyByStatus(0) }); }
    }
  }

  // Some upstream proxies / nginx return HTML on errors — guard the JSON parse.
  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    payload = await response.json().catch(() => null);
  }

  if (!response.ok || (payload && payload.success === false)) {
    const serverMessage = payload?.message;
    throw new ApiError({
      status: response.status,
      payload,
      // Prefer server-provided message if it looks meaningful; otherwise map.
      message: serverMessage && serverMessage.length < 240 ? serverMessage : friendlyByStatus(response.status),
    });
  }

  // Successful but non-JSON response (rare — e.g. empty 204): return null.
  if (!payload) return null;
  return payload.data ?? payload;
}

async function getReportFileBlob(reportId) {
  const response = await rawFetch(`/reports/${encodeURIComponent(reportId)}/file`, {});
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new ApiError({ status: response.status, message: payload?.message || friendlyByStatus(response.status) });
  }
  return response.blob();
}

async function openReportFile(reportId, fileName = 'medical-report', download = false) {
  // Open the tab during the user's click event. Opening it only after the
  // authenticated fetch resolves is treated as an unsolicited popup by Safari
  // and some Chromium configurations.
  const previewTab = download ? null : window.open('', '_blank');
  if (!download && !previewTab) {
    throw new ApiError({ status: 0, message: 'Your browser blocked the report preview. Allow pop-ups for Hospitra or use Download.' });
  }
  if (previewTab) {
    previewTab.opener = null;
    previewTab.document.title = 'Loading report…';
    if (previewTab.document.body) previewTab.document.body.textContent = 'Loading report…';
  }
  let blob;
  try {
    blob = await getReportFileBlob(reportId);
  } catch (error) {
    previewTab?.close();
    throw error;
  }
  const url = URL.createObjectURL(blob);
  if (download) {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } else {
    previewTab.location.replace(url);
  }
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export const api = {
  getCatalog: () => request('/catalog'),
  searchMarketplace: (params = {}) => request(`/search?${new URLSearchParams(Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')).toString()}`),
  getProvider: (id) => request(`/providers/${id}`),
  getServices: () => request('/services'),
  getDoctors: (params = {}) => request(`/doctors?${new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString()}`),

  // IP-geo (public) + public feature-flag snapshot
  geo: () => request('/geo/location'),
  getPublicFlags: () => request('/flags'),

  // Insurance display shell (dark until INSURANCE_DISPLAY_ENABLED)
  getInsuranceNetwork: () => request('/insurance/network'),
  getInsurancePolicies: () => request('/insurance/policies'),
  addInsurancePolicy: (body) => request('/insurance/policies', { method: 'POST', body }),
  removeInsurancePolicy: (id) => request(`/insurance/policies/${id}`, { method: 'DELETE' }),

  // DPDP consent (§6) + retention (§8)
  getDpdpPolicy: () => request('/dpdp/policy'),
  saveConsent: (body) => request('/dpdp/consent', { method: 'POST', body }),
  getConsent: () => request('/dpdp/consent'),

  sendOtp: (body) => request('/auth/send-otp', { method: 'POST', body }),
  verifyOtp: (body) => request('/auth/verify-otp', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  register: (body) => request('/auth/register', { method: 'POST', body }),
  me: () => request('/auth/me'),
  logout: () => request('/auth/logout', { method: 'POST' }),
  changePassword: (body) => request('/auth/change-password', { method: 'POST', body }),

  createBooking: (body) => request('/bookings', { method: 'POST', body }),
  cancelBooking: (id) => request(`/bookings/${id}/cancel`, { method: 'PATCH' }),
  // Move an existing booking to a new date/slot (owner only).
  rescheduleBooking: (id, body) => request(`/bookings/${id}/reschedule`, { method: 'PATCH', body }),
  // A doctor's open consultation slots for a date (generated minus already-booked).
  getDoctorSlots: (providerId, doctorId, date) => request(`/providers/${providerId}/doctors/${doctorId}/slots?date=${encodeURIComponent(date)}`),
  createPaymentOrder: (body) => request('/payments/order', { method: 'POST', body }),

  getUserDashboard: () => request('/user/dashboard'),
  updateUserProfile: (body) => request('/user/profile', { method: 'PATCH', body }),

  getProviderDashboard: () => request('/provider/dashboard'),
  updateProviderProfile: (body) => request('/provider/profile', { method: 'PATCH', body }),
  addProviderService: (body) => request('/provider/services', { method: 'POST', body }),
  // Provider doctor roster CRUD (revenueSharePercent is provider-set here).
  getProviderDoctors: () => request('/provider/doctors'),
  addDoctor: (body) => request('/provider/doctors', { method: 'POST', body }),
  updateDoctor: (id, body) => request(`/provider/doctors/${id}`, { method: 'PATCH', body }),
  removeDoctor: (id) => request(`/provider/doctors/${id}`, { method: 'DELETE' }),
  // Provider mints/refreshes a doctor's login (returns the one-time temp password).
  inviteDoctor: (id) => request(`/provider/doctors/${id}/invite`, { method: 'POST', body: {} }),
  // Provider packages (bundles of the provider's own services).
  getProviderPackages: () => request('/provider/packages'),
  addPackage: (body) => request('/provider/packages', { method: 'POST', body }),
  updatePackage: (id, body) => request(`/provider/packages/${id}`, { method: 'PATCH', body }),
  removePackage: (id) => request(`/provider/packages/${id}`, { method: 'DELETE' }),
  // Universal package catalog (admin-defined; corporate-eligible mapping).
  getUniversalPackages: (city) => request(`/universal-packages${city ? `?city=${encodeURIComponent(city)}` : ''}`),
  getUniversalPackage: (id) => request(`/universal-packages/${id}`),
  // coords ({lat,lng}, optional) makes the server compute distanceKm per provider, nearest-first.
  getUniversalPackageProviders: (id, options = {}) => {
    const params = new URLSearchParams();
    if (options?.lat != null && options?.lng != null) { params.set('lat', options.lat); params.set('lng', options.lng); }
    if (options?.date) params.set('date', options.date);
    if (options?.slot) params.set('slot', options.slot);
    if (options?.city) params.set('city', options.city);
    return request(`/universal-packages/${id}/providers${params.size ? `?${params}` : ''}`);
  },
  getUniversalPackageSlots: (id, date, city) => request(`/universal-packages/${id}/slots?date=${encodeURIComponent(date)}${city ? `&city=${encodeURIComponent(city)}` : ''}`),
  // Pre-booking coupon preview; the discount is recomputed server-side at booking.
  validateUniversalPackageCoupon: (id, coupon) => request(`/universal-packages/${id}/validate-coupon`, { method: 'POST', body: { coupon } }),
  // Package-first booking: slot + coupon chosen, then a Hospitra-mapped provider.
  bookUniversalPackage: (id, body) => request(`/universal-packages/${id}/book`, { method: 'POST', body }),
  getAdminUniversalPackages: () => request('/admin/universal-packages'),
  createUniversalPackage: (body) => request('/admin/universal-packages', { method: 'POST', body }),
  updateUniversalPackage: (id, body) => request(`/admin/universal-packages/${id}`, { method: 'PATCH', body }),
  deleteUniversalPackage: (id) => request(`/admin/universal-packages/${id}`, { method: 'DELETE' }),
  updateUniversalPackageProviders: (id, providerIds) => request(`/admin/universal-packages/${id}/providers`, { method: 'PATCH', body: { providerIds } }),
  // Doctor self-service.
  getDoctorDashboard: () => request('/doctor/dashboard'),
  updateDoctorProfile: (body) => request('/doctor/profile', { method: 'PATCH', body }),
  updateProviderService: (id, body) => request(`/provider/services/${id}`, { method: 'PATCH', body }),
  deleteProviderService: (id) => request(`/provider/services/${id}`, { method: 'DELETE' }),
  updateProviderBookingStatus: (id, status) => request(`/provider/bookings/${id}/status`, { method: 'PATCH', body: { status } }),
  uploadProviderReport: (body) => request('/provider/reports', { method: 'POST', body }),
  uploadProviderReportFile: (formData) => request('/provider/report-upload', { method: 'POST', body: formData }),
  deleteProviderReport: (id) => request(`/provider/reports/${id}`, { method: 'DELETE' }),
  replaceProviderReportFile: (id, storageKey) => request(`/provider/reports/${id}/file`, { method: 'PATCH', body: { storageKey } }),
  sendProviderReport: (id) => request(`/provider/reports/${id}/send`, { method: 'POST' }),
  getReportFileBlob,
  openReportFile,

  // Patient-uploaded documents (users manage files on their own bookings).
  uploadUserFile: (formData) => request('/user/upload', { method: 'POST', body: formData }),
  uploadUserDocument: (body) => request('/user/reports', { method: 'POST', body }),
  deleteUserDocument: (id) => request(`/user/reports/${id}`, { method: 'DELETE' }),
  replaceUserDocumentFile: (id, storageKey) => request(`/user/reports/${id}/file`, { method: 'PATCH', body: { storageKey } }),
  buyPromotion: (body) => request('/provider/promotions', { method: 'POST', body }),

  createPartnerLead: (body) => request('/partner-leads', { method: 'POST', body }),
  createCorporateRequest: (body) => request('/corporate/requests', { method: 'POST', body }),
  getCorporateDashboard: () => request('/corporate/dashboard'),
  addCorporateEmployee: (body) => request('/corporate/employees', { method: 'POST', body }),

  createEmergencyRequest: (body) => request('/emergency/request', { method: 'POST', body }),
  getEmergencyRequest: (caseNumber) => request(`/emergency/${encodeURIComponent(caseNumber)}`),
  getAmbulanceProviders: () => request('/ambulance/providers'),

  getAdminDashboard: () => request('/admin/dashboard'),
  getAdminBooking: (id) => request(`/admin/bookings/${id}`),
  getAdminReports: () => request('/admin/reports'),
  getAdminConfigs: () => request('/admin/configs'),
  updateAdminConfigs: (body) => request('/admin/configs', { method: 'PATCH', body }),
  updateProviderStatus: (id, status) => request(`/admin/providers/${id}/status`, { method: 'PATCH', body: { status } }),
  deleteProvider: (id) => request(`/admin/providers/${id}`, { method: 'DELETE' }),
  // Admin edits a provider's classification (type) / specialties.
  updateProvider: (id, body) => request(`/admin/providers/${id}`, { method: 'PATCH', body }),
  // Provision a patient/provider account (admin only). Server mints a one-time
  // temp password (mustChangePassword=true); admin role is blocked server-side.
  createUser: (body) => request('/admin/users', { method: 'POST', body }),
  // Edit a user's display fields (admin only). Server allowlists name + phone.
  updateUser: (id, body) => request(`/admin/users/${id}`, { method: 'PATCH', body }),
  // Reset a user's password (admin only). Mints a NEW one-time temp password,
  // returns it for the admin to share (+ emails it). The original is hashed and
  // can never be shown.
  resetUserPassword: (id) => request(`/admin/users/${id}/reset-password`, { method: 'POST', body: {} }),
  // Corporate companies (admin only): create a company + its HR account in one
  // step; list a safe summary.
  createCompany: (body) => request('/admin/companies', { method: 'POST', body }),
  getAdminCompanies: () => request('/admin/companies'),
  getAdminCompany: (id) => request(`/admin/companies/${id}`),
  updateAdminCompany: (id, body) => request(`/admin/companies/${id}`, { method: 'PATCH', body }),
  updateAdminCompanyStatus: (id, status) => request(`/admin/companies/${id}/status`, { method: 'PATCH', body: { status } }),
  deleteAdminCompany: (id) => request(`/admin/companies/${id}`, { method: 'DELETE' }),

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

  // Family CRUD (PRD §7)
  getFamily: () => request('/user/family'),
  addFamilyMember: (body) => request('/user/family', { method: 'POST', body }),
  updateFamilyMember: (familyId, body) => request(`/user/family/${familyId}`, { method: 'PATCH', body }),
  removeFamilyMember: (familyId) => request(`/user/family/${familyId}`, { method: 'DELETE' }),

  // Follow-up scheduling (PRD §5 step 25)
  scheduleFollowUp: (bookingId, body) => request(`/bookings/${bookingId}/follow-up`, { method: 'POST', body }),

  // Provider availability slot management (PRD §6.3)
  updateProviderAvailability: (body) => request('/provider/availability', { method: 'PATCH', body }),
  updateServiceAvailability: (serviceId, body) => request(`/provider/services/${serviceId}/availability`, { method: 'PATCH', body }),
  // Provider slot blocking — take a (date, slot) off the market, optionally per doctor.
  blockSlot: (body) => request('/provider/blocked-slots', { method: 'PATCH', body }),
  unblockSlot: (body) => request('/provider/blocked-slots', { method: 'DELETE', body }),

  // Corporate B2B sales pipeline (PRD §3)
  submitB2BRequest: (body) => request('/corporate/b2b/requests', { method: 'POST', body }),
  getMyB2BPipelines: () => request('/corporate/b2b/pipelines'),
  acceptB2BQuotation: (pipelineId) => request(`/corporate/b2b/pipelines/${pipelineId}/accept`, { method: 'PATCH', body: { confirm: 'I ACCEPT THIS QUOTATION' } }),
  rejectB2BQuotation: (pipelineId, reason) => request(`/corporate/b2b/pipelines/${pipelineId}/reject`, { method: 'PATCH', body: { reason } }),
  signB2BAgreement: (pipelineId, signedName) => request(`/corporate/b2b/pipelines/${pipelineId}/sign`, { method: 'PATCH', body: { confirm: 'I AGREE TO THESE TERMS', signedName } }),
  // Admin B2B operations
  createAdminB2BLead: (body) => request('/admin/b2b/pipelines', { method: 'POST', body }),
  getAdminB2BPipelines: (status = 'all') => request(`/admin/b2b/pipelines?status=${encodeURIComponent(status)}`),
  getAdminB2BPipeline: (id) => request(`/admin/b2b/pipelines/${id}`),
  setB2BAnalysis: (id, body) => request(`/admin/b2b/pipelines/${id}/analysis`, { method: 'PATCH', body }),
  setB2BQuotation: (id, body) => request(`/admin/b2b/pipelines/${id}/quotation`, { method: 'PATCH', body }),
  setB2BAgreement: (id, body) => request(`/admin/b2b/pipelines/${id}/agreement`, { method: 'PATCH', body }),
  scheduleB2BService: (id, body) => request(`/admin/b2b/pipelines/${id}/scheduled-services`, { method: 'POST', body }),
  updateB2BScheduledService: (id, svcId, body) => request(`/admin/b2b/pipelines/${id}/scheduled-services/${svcId}`, { method: 'PATCH', body }),

  // DPDP — data portability + erasure (Digital Personal Data Protection Act, 2023)
  downloadDataExport: async () => {
    // Returns a Blob the caller can pipe straight into a download link.
    // Bypasses request() because the response is an attachment, not the
    // {success, data} envelope.
    const r = await fetch(`${MARKETPLACE_ROOT}/user/data-export`, { headers: { ...authHeaders() } });
    if (!r.ok) {
      const text = await r.text().catch(() => '');
      throw new ApiError({ status: r.status, message: friendlyByStatus(r.status, text) });
    }
    return r.blob();
  },
  requestAccountDeletion: (reason) => request('/user/account', { method: 'DELETE', body: { confirm: 'DELETE MY ACCOUNT', reason } }),
  cancelAccountDeletion: () => request('/user/account/cancel-deletion', { method: 'POST', body: {} }),

  // KYC — provider documents + admin verification
  uploadKycDocument: (formData) => request('/provider/kyc/documents', { method: 'POST', body: formData }),
  getProviderKyc: () => request('/provider/kyc'),
  getAdminKyc: (status = 'pending_review') => request(`/admin/kyc?status=${encodeURIComponent(status)}`),
  verifyKycDocument: (docId) => request(`/admin/kyc/${docId}/verify`, { method: 'PATCH' }),
  rejectKycDocument: (docId, reason) => request(`/admin/kyc/${docId}/reject`, { method: 'PATCH', body: { reason } }),
  downloadKycDocument: async (docId) => {
    const r = await fetch(`${MARKETPLACE_ROOT}/provider/kyc/documents/${encodeURIComponent(docId)}/file`, { headers: { ...authHeaders() } });
    if (!r.ok) {
      let payload = null;
      if ((r.headers.get('content-type') || '').includes('application/json')) payload = await r.json().catch(() => null);
      throw new ApiError({ status: r.status, message: payload?.message || friendlyByStatus(r.status) });
    }
    return {
      blob: await r.blob(),
      fileName: (r.headers.get('content-disposition') || '').match(/filename="([^"]+)"/)?.[1] || 'kyc-document',
    };
  },

  // Bed availability (hospitals only)
  updateBeds: (body) => request('/provider/beds', { method: 'PATCH', body }),
  acknowledgeEmergency: (caseNumber) => request(`/admin/emergency/${encodeURIComponent(caseNumber)}/acknowledge`, { method: 'PATCH' }),

  // Live chat — user ↔ support
  openChatThread: (subject) => request('/chat/threads', { method: 'POST', body: { subject } }),
  getMyChatThreads: () => request('/chat/threads'),
  getChatMessages: (threadId) => request(`/chat/threads/${threadId}/messages`),
  sendChatMessage: (threadId, body) => request(`/chat/threads/${threadId}/messages`, { method: 'POST', body: { body } }),
  getAdminChatThreads: () => request('/admin/chat/threads'),
  closeChatThread: (threadId) => request(`/admin/chat/threads/${threadId}/close`, { method: 'PATCH' }),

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

  // Super Admin slot management (ENH-4)
  getProviderUnavailableSlots: (providerId, date) => request(`/providers/${providerId}/unavailable-slots?date=${encodeURIComponent(date)}`),
  getSlotTemplates: () => request('/slot-templates'),
  getAdminSlotTemplates: () => request('/admin/slot-templates'),
  createSlotTemplate: (body) => request('/admin/slot-templates', { method: 'POST', body }),
  updateSlotTemplate: (id, body) => request(`/admin/slot-templates/${id}`, { method: 'PATCH', body }),
  deleteSlotTemplate: (id) => request(`/admin/slot-templates/${id}`, { method: 'DELETE' }),
};
