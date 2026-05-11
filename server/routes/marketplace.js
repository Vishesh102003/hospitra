import { Router } from 'express';
import { sendOtp as sendOtpTemplate, startVerify, confirmVerify, cancelVerify } from '../utils/messagebird.js';
import { dispatch as dispatchNotification } from '../utils/notify.js';
import { connectMongo } from '../db/mongo.js';
import { makeStore, touch, persistItem } from '../db/store.js';
import { upload, publicUrl } from '../utils/upload.js';

const router = Router();
const db = await connectMongo();

const now = () => new Date().toISOString();
const id = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const bookingCode = () => `HSP${Math.floor(100000 + Math.random() * 900000)}`;
const otpCode = () => String(Math.floor(1000 + Math.random() * 9000));

const sessions = new Map();
// Map<phoneE164, { code, expiresAt, attempts, role }>
const otpStore = new Map();
const OTP_TTL_MS = 5 * 60 * 1000;

function normalizePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length > 10) return `+${digits}`;
  return `+91${digits}`;
}

const SEED_PROVIDERS = [
  {
    id: 'provider-city-hospital',
    ownerUserId: 'provider-user-demo',
    name: 'Bangalore City Hospital',
    type: 'hospital',
    status: 'verified',
    location: 'Indiranagar, Bangalore',
    area: 'Indiranagar',
    distanceKm: 1.8,
    rating: 4.8,
    reviewCount: 1260,
    verified: true,
    featured: true,
    emergency: true,
    traumaCenter: true,
    ambulance: true,
    bedAvailability: { icu: 4, general: 18, emergency: 7 },
    phone: '+91 80444 22000',
    address: '12 CMH Road, Indiranagar, Bangalore',
    overview: 'Multi-speciality hospital with emergency care, diagnostics, surgical support, and admission coordination.',
    timings: '24/7 emergency, OPD 8:00 AM - 8:00 PM',
    specialties: ['Cardiology', 'Emergency', 'General Medicine', 'Neurology'],
    photos: ['Emergency desk', 'Cardiology OPD', 'Diagnostics wing'],
    doctors: [
      { id: 'doc-smith', name: 'Dr. Arjun Smith', specialty: 'Cardiology', experience: '14 years', fee: 800, rating: 4.9 },
      { id: 'doc-meera', name: 'Dr. Meera Nair', specialty: 'General Medicine', experience: '11 years', fee: 650, rating: 4.7 },
    ],
    availability: ['09:00 AM', '10:00 AM', '11:00 AM', '04:00 PM'],
    promotion: { active: true, plan: 'Top search placement', expiresAt: '2026-06-30' },
  },
  {
    id: 'provider-green-diagnostics',
    name: 'GreenLine Diagnostics',
    type: 'diagnostic',
    status: 'verified',
    location: 'Koramangala, Bangalore',
    area: 'Koramangala',
    distanceKm: 3.2,
    rating: 4.7,
    reviewCount: 920,
    verified: true,
    featured: true,
    emergency: false,
    traumaCenter: false,
    ambulance: false,
    bedAvailability: null,
    phone: '+91 80444 33000',
    address: '80 Feet Road, Koramangala, Bangalore',
    overview: 'Diagnostic center offering same-day reports, home collection, and corporate health package execution.',
    timings: '6:00 AM - 9:00 PM',
    specialties: ['Blood Tests', 'Radiology', 'Health Packages', 'Home Collection'],
    photos: ['Lab reception', 'Sample collection bay', 'Digital report desk'],
    doctors: [],
    availability: ['07:00 AM', '08:30 AM', '10:30 AM', '05:00 PM'],
    promotion: { active: true, plan: 'Diagnostics spotlight', expiresAt: '2026-05-31' },
  },
  {
    id: 'provider-family-clinic',
    name: 'Nova Family Clinic',
    type: 'clinic',
    status: 'verified',
    location: 'HSR Layout, Bangalore',
    area: 'HSR Layout',
    distanceKm: 4.6,
    rating: 4.6,
    reviewCount: 540,
    verified: true,
    featured: false,
    emergency: false,
    traumaCenter: false,
    ambulance: false,
    bedAvailability: null,
    phone: '+91 80444 44000',
    address: 'Sector 2, HSR Layout, Bangalore',
    overview: 'Neighborhood clinic for family consultations, pediatric visits, preventive screenings, and follow-up care.',
    timings: '8:00 AM - 8:30 PM',
    specialties: ['Pediatrics', 'General Medicine', 'Screenings', 'Vaccination'],
    photos: ['Clinic front desk', 'Consult room', 'Pediatric bay'],
    doctors: [
      { id: 'doc-riya', name: 'Dr. Riya Kapoor', specialty: 'Pediatrics', experience: '9 years', fee: 600, rating: 4.8 },
    ],
    availability: ['09:30 AM', '12:00 PM', '03:30 PM', '06:30 PM'],
    promotion: { active: false, plan: null, expiresAt: null },
  },
  {
    id: 'provider-lifeline-trauma',
    name: 'Lifeline Trauma Center',
    type: 'hospital',
    status: 'verified',
    location: 'Whitefield, Bangalore',
    area: 'Whitefield',
    distanceKm: 7.4,
    rating: 4.5,
    reviewCount: 780,
    verified: true,
    featured: false,
    emergency: true,
    traumaCenter: true,
    ambulance: true,
    bedAvailability: { icu: 2, general: 11, emergency: 5 },
    phone: '+91 80444 55000',
    address: 'ITPL Main Road, Whitefield, Bangalore',
    overview: 'Emergency-first hospital with trauma care, ambulance coordination, and round-the-clock critical support.',
    timings: '24/7 emergency, OPD 9:00 AM - 7:00 PM',
    specialties: ['Emergency', 'Trauma', 'Critical Care', 'Orthopedics'],
    photos: ['Ambulance bay', 'Emergency ward', 'Critical care unit'],
    doctors: [{ id: 'doc-vikram', name: 'Dr. Vikram Shah', specialty: 'Emergency', experience: '16 years', fee: 950, rating: 4.7 }],
    availability: ['Now', '09:00 AM', '01:00 PM', '05:00 PM'],
    promotion: { active: false, plan: null, expiresAt: null },
  },
];

const SEED_SERVICES = [
  service('svc-cardio-consult', 'provider-city-hospital', 'Cardiology Consultation', 'Doctor consultation', 'Doctor Appointments', 'Cardiology', 800, '30 min', 'Carry previous ECG or prescription records if available.', ['09:00 AM', '10:00 AM', '11:00 AM', '04:00 PM']),
  service('svc-emergency-bed', 'provider-city-hospital', 'Emergency Bed Coordination', 'Hospital Services', 'Hospital Services', 'Emergency', 0, 'Immediate', 'Free emergency discovery. Provider charges are billed separately.', ['Now']),
  service('svc-cbc', 'provider-green-diagnostics', 'CBC Test', 'Diagnostic test', 'Diagnostics', 'Blood Tests', 350, '15 min', 'No fasting required.', ['07:00 AM', '08:30 AM', '10:30 AM', '05:00 PM']),
  service('svc-executive-check', 'provider-green-diagnostics', 'Executive Health Check', 'Health packages', 'Diagnostics', 'Health Packages', 1999, '2 hr', 'Fasting for 10-12 hours recommended.', ['07:00 AM', '08:30 AM', '10:30 AM']),
  service('svc-family-consult', 'provider-family-clinic', 'General Consultation', 'Doctor consultation', 'Doctor Appointments', 'General Medicine', 500, '25 min', 'Bring current medication list.', ['09:30 AM', '12:00 PM', '03:30 PM', '06:30 PM']),
  service('svc-pediatric', 'provider-family-clinic', 'Pediatric Visit', 'Doctor consultation', 'Doctor Appointments', 'Pediatrics', 600, '25 min', 'Carry vaccination records for children.', ['09:30 AM', '12:00 PM', '06:30 PM']),
  service('svc-ambulance', 'provider-lifeline-trauma', 'Ambulance Dispatch', 'Emergency services', 'Ambulance', 'Emergency', 1200, 'Immediate', 'Share live location and patient condition.', ['Now']),
  service('svc-trauma', 'provider-lifeline-trauma', 'Trauma Emergency Intake', 'Emergency services', 'Hospital Services', 'Trauma', 0, 'Immediate', 'Free discovery and intake request.', ['Now']),
];

const SEED_USERS = [
  user('user-demo', 'patient', 'John Doe', '+91 9876543210', 'patient@hospitra.com', 'password123', { family: [{ id: 'family-1', name: 'Asha Doe', relation: 'Mother', age: 58 }], corporateCode: 'CORP30' }),
  user('provider-user-demo', 'provider', 'City Hospital Admin', '+91 9000000001', 'provider@hospitra.com', 'password123', { providerId: 'provider-city-hospital' }),
  user('corporate-user-demo', 'corporate', 'Acme HR Admin', '+91 9000000002', 'corporate@hospitra.com', 'password123', { companyId: 'corp-acme' }),
  user('admin-demo', 'admin', 'Hospitra Admin', '+91 9000000003', 'admin@hospitra.com', 'password123'),
];

const SEED_NOTIFICATIONS = [
  { id: 'notif-1', userId: 'user-demo', channel: 'WhatsApp', title: 'Booking confirmed', message: 'Your cardiology appointment is confirmed.', read: false, createdAt: now() },
  { id: 'notif-2', userId: 'provider-user-demo', channel: 'Dashboard', title: 'New booking', message: 'HSP123456 is confirmed.', read: false, createdAt: now() },
];

const SEED_REPORTS = [{ id: 'report-1', userId: 'user-demo', bookingId: 'HSP654321', title: 'Complete Blood Count', providerName: 'GreenLine Diagnostics', status: 'Available', uploadedAt: now(), summary: 'CBC report is ready to view and download.' }];
const SEED_CORP_COMPANIES = [{ id: 'corp-acme', name: 'Acme Technologies', code: 'CORP30', discountPercent: 30, plan: 'Annual wellness + diagnostics', employees: [{ id: 'emp-1', name: 'John Doe', email: 'patient@hospitra.com', phone: '+91 9876543210', members: 2, status: 'active' }] }];

// All persisted collections live under db `hospitra` with namespaced names like
// `hospitra.users`, `hospitra.bookings`, etc.  If Mongo is unreachable we
// silently fall back to in-memory so dev still works offline.
const providers          = await makeStore({ db, name: 'providers',           seed: SEED_PROVIDERS });
const services           = await makeStore({ db, name: 'services',            seed: SEED_SERVICES });
const users              = await makeStore({ db, name: 'users',               seed: SEED_USERS });
const bookings           = await makeStore({ db, name: 'bookings',            seed: [
  booking('booking-seed-1', 'HSP123456', 'user-demo', 'provider-city-hospital', 'svc-cardio-consult', '2026-05-08', '10:00 AM', 'confirmed', 800),
  booking('booking-seed-2', 'HSP654321', 'user-demo', 'provider-green-diagnostics', 'svc-cbc', '2026-05-10', '07:00 AM', 'completed', 350),
] });
const reports            = await makeStore({ db, name: 'reports',             seed: SEED_REPORTS });
const notifications      = await makeStore({ db, name: 'notifications',       seed: SEED_NOTIFICATIONS });
const partnerLeads       = await makeStore({ db, name: 'partnerLeads',        seed: [] });
const corporateRequests  = await makeStore({ db, name: 'corporateRequests',   seed: [] });
const emergencyRequests  = await makeStore({ db, name: 'emergencyRequests',   seed: [] });
const promotions         = await makeStore({ db, name: 'promotions',          seed: [] });
const invoices           = await makeStore({ db, name: 'invoices',            seed: [] });
const reviews            = await makeStore({ db, name: 'reviews',             seed: [] });
const corporateCompanies = await makeStore({ db, name: 'corporateCompanies',  seed: SEED_CORP_COMPANIES });
const disputes           = await makeStore({ db, name: 'disputes',            seed: [] });
const subscriptions      = await makeStore({ db, name: 'subscriptions',       seed: [] });
const ads                = await makeStore({ db, name: 'ads',                 seed: [] });
const adClicks           = await makeStore({ db, name: 'adClicks',            seed: [] });
const healthCamps        = await makeStore({ db, name: 'healthCamps',         seed: [] });

// Subscription catalog (static, exposed via /subscriptions/plans)
const SUBSCRIPTION_PLANS = [
  { id: 'plan-provider-basic',      role: 'provider',  name: 'Basic Storefront',     priceMonthly: 999,  features: ['Storefront listing', 'Up to 50 bookings/mo', 'Email support'], commissionPercent: 12 },
  { id: 'plan-provider-pro',        role: 'provider',  name: 'Pro Storefront',       priceMonthly: 2499, features: ['Featured listing', 'Unlimited bookings', 'Photo + video uploads', 'Priority support'], commissionPercent: 8 },
  { id: 'plan-provider-enterprise', role: 'provider',  name: 'Enterprise',           priceMonthly: 7999, features: ['Top placement', 'Banner ads included', 'Dedicated CSM', 'Custom branding'], commissionPercent: 5 },
  { id: 'plan-corporate-starter',   role: 'corporate', name: 'Corporate Starter',    priceMonthly: 4999, features: ['Up to 50 employees', 'Annual checkups', 'Wellness reports'], commissionPercent: 0 },
  { id: 'plan-corporate-growth',    role: 'corporate', name: 'Corporate Growth',     priceMonthly: 14999, features: ['Up to 500 employees', 'Health camps', 'Family coverage'], commissionPercent: 0 },
  { id: 'plan-corporate-scale',     role: 'corporate', name: 'Corporate Scale',      priceMonthly: 39999, features: ['Unlimited employees', 'On-site clinics', 'Custom analytics'], commissionPercent: 0 },
];

// Ad inventory catalog (placements + base prices per day)
const AD_PLACEMENTS = [
  { id: 'home-banner',      name: 'Home banner',         description: 'Top-of-page banner on Hospitra Home',           pricePerDay: 1500, dimensions: '1280x320', surface: 'banner' },
  { id: 'search-banner',    name: 'Search results banner', description: 'Sticky banner above search results',          pricePerDay: 900,  dimensions: '960x180',  surface: 'banner' },
  { id: 'category-tile',    name: 'Category spotlight',  description: 'Featured tile inside a service category',      pricePerDay: 600,  dimensions: '600x320',  surface: 'tile' },
  { id: 'video-tour',       name: 'Storefront video tour', description: 'Embedded video on the storefront page',      pricePerDay: 400,  dimensions: '1280x720 (mp4)', surface: 'video' },
];

const GST_RATE = 0.18;

function buildInvoice(booking) {
  const subtotal = booking.amount;
  const taxableValue = Math.round(subtotal / (1 + GST_RATE));
  const tax = subtotal - taxableValue;
  const cgst = Math.round(tax / 2);
  const sgst = tax - cgst;
  return {
    id: id('inv'),
    invoiceNumber: `INV-${booking.bookingId}`,
    bookingId: booking.bookingId,
    userId: booking.userId,
    providerId: booking.providerId,
    issuedAt: now(),
    subtotal,
    taxableValue,
    cgst,
    sgst,
    gstRate: GST_RATE,
    discount: booking.discount || 0,
    total: subtotal,
    paymentMethod: booking.paymentMethod,
    paymentStatus: booking.paymentStatus,
  };
}

function recomputeProviderRating(providerId) {
  const provider = providers.find((item) => item.id === providerId);
  if (!provider) return;
  const list = reviews.filter((item) => item.providerId === providerId);
  if (!list.length) return;
  const avg = list.reduce((sum, item) => sum + item.rating, 0) / list.length;
  provider.rating = Math.round(avg * 10) / 10;
  provider.reviewCount = (provider.reviewCount || 0) + 0; // existing seed count + new (kept simple)
}

// Reminder scheduler — checks every minute, queues reminder notification 24h before booking
const REMINDER_WINDOW_MS = 24 * 60 * 60 * 1000;
const remindedBookings = new Set();
function reminderTick() {
  const target = Date.now() + REMINDER_WINDOW_MS;
  bookings.forEach((item) => {
    if (remindedBookings.has(item.id)) return;
    if (!['pending', 'confirmed'].includes(item.status)) return;
    if (!item.date) return;
    const ts = Date.parse(`${item.date}T09:00:00`);
    if (Number.isNaN(ts)) return;
    if (ts <= target && ts > Date.now()) {
      const provider = providers.find((p) => p.id === item.providerId);
      addNotification(item.userId, 'Appointment reminder', `Reminder: ${provider?.name || 'your appointment'} on ${item.date} ${item.slot ? 'at ' + item.slot : ''}.`, 'WhatsApp');
      if (provider?.ownerUserId) addNotification(provider.ownerUserId, 'Upcoming appointment', `Reminder for booking ${item.bookingId} tomorrow.`, 'Dashboard');
      remindedBookings.add(item.id);
    }
  });
}
setInterval(reminderTick, 60 * 1000);
setTimeout(reminderTick, 2000);

function service(id, providerId, name, category, serviceType, specialty, price, duration, preparation, availability) {
  return { id, providerId, name, category, serviceType, specialty, price, duration, preparation, availability, active: true };
}

function user(id, role, name, phone, email, password, extra = {}) {
  return { id, role, name, phone, email, password, createdAt: now(), ...extra };
}

function booking(id, bookingId, userId, providerId, serviceId, date, slot, status, amount) {
  const u = users?.find((item) => item.id === userId);
  return { id, bookingId, userId, providerId, serviceId, date, slot, patient: { name: u?.name || 'Patient', phone: u?.phone || '', email: u?.email || '' }, amount, discount: 0, paymentMethod: 'UPI', paymentStatus: amount ? 'paid' : 'not_required', status, createdAt: now(), updatedAt: now() };
}

function publicUser(item) {
  if (!item) return null;
  const { password, ...safe } = item;
  return safe;
}

function providerServices(providerId) {
  return services.filter((item) => item.providerId === providerId && item.active !== false);
}

function enrichProvider(provider) {
  const ownedServices = providerServices(provider.id);
  const paid = ownedServices.filter((item) => item.price > 0).map((item) => item.price);
  return { ...provider, services: ownedServices, minPrice: paid.length ? Math.min(...paid) : 0, serviceCount: ownedServices.length };
}

function enrichBooking(item) {
  return { ...item, provider: providers.find((provider) => provider.id === item.providerId), service: services.find((serviceItem) => serviceItem.id === item.serviceId) };
}

function sections() {
  const all = providers.map(enrichProvider);
  return {
    nearbyHospitals: all.filter((item) => item.type === 'hospital').sort((a, b) => a.distanceKm - b.distanceKm),
    topDiagnostics: all.filter((item) => item.type === 'diagnostic'),
    popularDoctors: all.flatMap((item) => item.doctors.map((doctor) => ({ ...doctor, providerId: item.id, providerName: item.name, location: item.location }))),
    healthPackages: services.filter((item) => item.category === 'Health packages'),
    emergencyServices: all.filter((item) => item.emergency || item.ambulance || item.traumaCenter),
    featuredProviders: all.filter((item) => item.featured),
  };
}

function dashboardPathFor(item) {
  if (item.role === 'provider') return '/provider-dashboard';
  if (item.role === 'corporate') return '/corporate-dashboard';
  if (item.role === 'admin') return '/admin-dashboard';
  return '/user-dashboard';
}

function tokenFor(item) {
  const token = Buffer.from(`${item.id}:${Date.now()}:${Math.random()}`).toString('base64url');
  sessions.set(token, item.id);
  return token;
}

function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const found = users.find((item) => item.id === sessions.get(token));
  if (!found) return res.status(401).json({ success: false, message: 'Authentication required.' });
  req.user = found;
  next();
}

function role(...roles) {
  return (req, res, next) => roles.includes(req.user.role) ? next() : res.status(403).json({ success: false, message: 'Access denied.' });
}

function ok(res, data, message = 'OK', status = 200) {
  res.status(status).json({ success: true, message, data });
}

function addNotification(userId, title, message, channel = 'Dashboard', extras = {}) {
  const record = { id: id('notif'), userId, channel, title, message, read: false, createdAt: now(), delivery: 'queued', ...extras };
  notifications.unshift(record);
  // Fire-and-forget real send to the right gateway
  const recipient = users.find((item) => item.id === userId);
  if (recipient && channel !== 'Dashboard') {
    dispatchNotification({ user: recipient, channel, title, message, templateId: extras.templateId, params: extras.params })
      .then((result) => {
        record.delivery = result.ok ? 'sent' : (result.dev ? 'dev' : 'failed');
        record.deliveryDetail = result.provider || result.error || result.skipped || '';
      })
      .catch((err) => { record.delivery = 'failed'; record.deliveryDetail = err.message; });
  } else if (channel === 'Dashboard') {
    record.delivery = 'in_app';
  }
  return record;
}

router.get('/catalog', (req, res) => ok(res, {
  providers: providers.map(enrichProvider),
  services,
  sections: sections(),
  filters: {
    locations: [...new Set(providers.map((item) => item.area))],
    specialties: [...new Set(providers.flatMap((item) => item.specialties))],
    serviceTypes: [...new Set(services.map((item) => item.serviceType))],
  },
  stats: { providers: providers.length, activeServices: services.length, bookings: bookings.length, emergencyPartners: providers.filter((item) => item.emergency).length },
}));

router.get('/search', (req, res) => {
  const q = String(req.query.q || '').toLowerCase();
  const location = String(req.query.location || '').toLowerCase();
  const specialty = String(req.query.specialty || '').toLowerCase();
  const serviceType = String(req.query.serviceType || '').toLowerCase();
  const maxDistance = Number(req.query.distance || 0);
  const maxPrice = Number(req.query.price || 0);
  const minRating = Number(req.query.rating || 0);
  const emergency = String(req.query.emergency || '') === 'true';

  const foundProviders = providers.map(enrichProvider).filter((provider) => {
    const text = [provider.name, provider.type, provider.location, provider.overview, provider.specialties.join(' '), provider.doctors.map((doctor) => `${doctor.name} ${doctor.specialty}`).join(' '), provider.services.map((item) => item.name).join(' ')].join(' ').toLowerCase();
    return (!q || text.includes(q)) &&
      (!location || provider.location.toLowerCase().includes(location) || provider.area.toLowerCase().includes(location)) &&
      (!specialty || provider.specialties.some((item) => item.toLowerCase().includes(specialty))) &&
      (!serviceType || provider.services.some((item) => item.serviceType.toLowerCase() === serviceType)) &&
      (!maxDistance || provider.distanceKm <= maxDistance) &&
      (!maxPrice || provider.services.some((item) => item.price <= maxPrice)) &&
      (!minRating || provider.rating >= minRating) &&
      (!emergency || provider.emergency || provider.ambulance || provider.traumaCenter);
  }).sort((a, b) => Number(b.featured) - Number(a.featured) || b.rating - a.rating);

  const foundServices = services.filter((item) => {
    const provider = providers.find((providerItem) => providerItem.id === item.providerId);
    const text = [item.name, item.category, item.serviceType, item.specialty, provider?.name, provider?.location].join(' ').toLowerCase();
    return (!q || text.includes(q)) && (!serviceType || item.serviceType.toLowerCase() === serviceType) && (!specialty || item.specialty.toLowerCase().includes(specialty)) && (!maxPrice || item.price <= maxPrice);
  }).map((item) => ({ ...item, provider: providers.find((provider) => provider.id === item.providerId) }));

  ok(res, { providers: foundProviders, services: foundServices, count: foundProviders.length, sections: sections() });
});

router.get('/providers', (req, res) => ok(res, providers.map(enrichProvider)));
router.get('/providers/:providerId', (req, res) => {
  const provider = providers.find((item) => item.id === req.params.providerId);
  if (!provider) return res.status(404).json({ success: false, message: 'Provider not found.' });
  ok(res, enrichProvider(provider));
});
router.get('/services', (req, res) => ok(res, services.map((item) => ({ ...item, provider: providers.find((provider) => provider.id === item.providerId) }))));

// --- OTP login (MessageBird) ---
router.post('/auth/send-otp', async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  if (!phone) return res.status(400).json({ success: false, message: 'Valid phone required.' });
  const role = req.body.role || 'patient';

  // Primary path: MessageBird Verify API — sends OTP via SMS, MessageBird
  // generates and tracks the token. Works for any phone number with no
  // template approval or opt-in needed.
  const verify = await startVerify({ to: phone, length: 6, ttl: 300 });
  if (verify.ok) {
    // Cancel any previously-issued verify for this phone (defensive).
    const prev = otpStore.get(phone);
    if (prev?.verifyId) cancelVerify({ id: prev.verifyId });
    otpStore.set(phone, { verifyId: verify.id, expiresAt: Date.now() + OTP_TTL_MS, attempts: 0, role });
    return ok(res, { phone, sent: true, delivery: 'queued', messageId: verify.id, providerStatus: verify.status }, 'OTP sent.');
  }

  // Fallback path: no MessageBird key configured — dev mode only.
  if (verify.dev) {
    const code = otpCode();
    otpStore.set(phone, { code, expiresAt: Date.now() + OTP_TTL_MS, attempts: 0, role });
    return ok(res, { phone, sent: true, delivery: 'dev', devCode: code }, 'OTP generated (no MessageBird key — dev mode).');
  }

  // Hard failure from MessageBird — surface the error.
  return res.status(502).json({
    success: false,
    message: `Could not send OTP: ${verify.error || 'MessageBird Verify failed.'}`,
    data: { providerStatus: verify.status, providerError: verify.payload },
  });
});

router.post('/auth/verify-otp', async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  const submitted = String(req.body.otp || '').trim();
  if (!phone) return res.status(400).json({ success: false, message: 'Phone required.' });
  const record = otpStore.get(phone);
  if (!record) return res.status(400).json({ success: false, message: 'Request a new OTP.' });
  if (Date.now() > record.expiresAt) { otpStore.delete(phone); return res.status(400).json({ success: false, message: 'OTP expired. Request a new one.' }); }
  record.attempts += 1;
  if (record.attempts > 5) { otpStore.delete(phone); return res.status(429).json({ success: false, message: 'Too many attempts. Try again later.' }); }

  // Production path: validate against MessageBird Verify API.
  if (record.verifyId) {
    const r = await confirmVerify({ id: record.verifyId, token: submitted });
    if (!r.ok) return res.status(400).json({ success: false, message: r.error || 'Invalid OTP.' });
  } else if (record.code) {
    // Dev fallback only — when no MessageBird key is configured.
    if (submitted !== record.code) return res.status(400).json({ success: false, message: 'Invalid OTP.' });
  } else {
    return res.status(400).json({ success: false, message: 'OTP state corrupted — request a new one.' });
  }
  otpStore.delete(phone);

  const desiredRole = req.body.role || record.role || 'patient';
  const phoneDigits = phone.replace(/\D/g, '');
  let found = users.find((item) => item.phone && phoneDigits.endsWith(String(item.phone).replace(/\D/g, '').slice(-10)) && item.role === desiredRole);
  if (!found) {
    const numeric = phone.replace(/^\+91/, '');
    found = user(id(desiredRole), desiredRole, req.body.name || `Hospitra ${desiredRole}`, numeric, `${numeric}@otp.hospitra.local`, 'otp-' + Date.now(), { family: [] });
    if (desiredRole === 'provider') {
      const provider = { ...providers[2], id: id('provider'), ownerUserId: found.id, name: `${found.name}'s Storefront`, status: 'pending', verified: false, featured: false };
      providers.unshift(provider);
      found.providerId = provider.id;
    }
    if (desiredRole === 'corporate') {
      const company = { id: id('corp'), name: `${found.name}'s Company`, code: `CORP${Math.floor(1000 + Math.random() * 9000)}`, discountPercent: 20, plan: 'Starter corporate health', employees: [] };
      corporateCompanies.push(company);
      found.companyId = company.id;
    }
    users.push(found);
  }
  return ok(res, { token: tokenFor(found), user: publicUser(found), dashboardPath: dashboardPathFor(found) }, 'OTP verified.');
});

router.post('/auth/login', (req, res) => {
  const email = String(req.body.email || '').toLowerCase();
  const found = users.find((item) => (item.email || '').toLowerCase() === email && item.password === req.body.password && (!req.body.role || item.role === req.body.role));
  if (!found) return res.status(401).json({ success: false, message: 'Invalid credentials. Demo password is password123.' });
  ok(res, { token: tokenFor(found), user: publicUser(found), dashboardPath: dashboardPathFor(found) }, 'Login successful.');
});

router.post('/auth/register', (req, res) => {
  const email = String(req.body.email || '').toLowerCase();
  if (!email) return res.status(400).json({ success: false, message: 'Email required.' });
  if (users.some((item) => (item.email || '').toLowerCase() === email)) return res.status(409).json({ success: false, message: 'An account already exists with this email.' });
  const next = user(id(req.body.role || 'patient'), req.body.role || 'patient', req.body.name, req.body.phone, req.body.email, req.body.password, { family: [] });
  if (next.role === 'provider') {
    const provider = { ...providers[2], id: id('provider'), ownerUserId: next.id, name: `${next.name}'s Healthcare Storefront`, status: 'pending', verified: false, featured: false };
    providers.unshift(provider);
    next.providerId = provider.id;
  }
  if (next.role === 'corporate') {
    const company = { id: id('corp'), name: `${next.name}'s Company`, code: `CORP${Math.floor(1000 + Math.random() * 9000)}`, discountPercent: 20, plan: 'Starter corporate health', employees: [] };
    corporateCompanies.push(company);
    next.companyId = company.id;
  }
  users.push(next);
  ok(res, { token: tokenFor(next), user: publicUser(next), dashboardPath: dashboardPathFor(next) }, 'Account created.', 201);
});

router.get('/auth/me', auth, (req, res) => ok(res, { user: publicUser(req.user), dashboardPath: dashboardPathFor(req.user) }));
router.post('/auth/logout', auth, (req, res) => ok(res, null, 'Logged out.'));

router.post('/bookings', auth, (req, res) => {
  const provider = providers.find((item) => item.id === req.body.providerId);
  const bookedService = services.find((item) => item.id === req.body.serviceId);
  if (!provider || !bookedService) return res.status(404).json({ success: false, message: 'Provider or service not found.' });
  const coupon = String(req.body.coupon || '').toUpperCase();
  const discountPercent = coupon === 'HOSPITRA10' ? 10 : coupon.startsWith('CORP') || req.user.corporateCode ? 30 : 0;
  const discount = Math.round((bookedService.price * discountPercent) / 100);
  const item = { id: id('booking'), bookingId: bookingCode(), userId: req.user.id, providerId: provider.id, serviceId: bookedService.id, date: req.body.date, slot: req.body.slot, patient: req.body.patient, amount: Math.max(0, bookedService.price - discount), discount, discountPercent, paymentMethod: req.body.paymentMethod, paymentStatus: bookedService.price ? 'paid' : 'not_required', status: provider.type === 'diagnostic' ? 'confirmed' : 'pending', createdAt: now(), updatedAt: now() };
  bookings.unshift(item);
  if (item.amount) invoices.unshift(buildInvoice(item));
  addNotification(req.user.id, 'Booking request received', `${provider.name} received booking ${item.bookingId}.`, 'WhatsApp');
  addNotification(req.user.id, 'Confirmation sent', `Email + SMS sent for ${item.bookingId}.`, 'Email');
  if (provider.ownerUserId) addNotification(provider.ownerUserId, 'New booking request', `${item.bookingId} is waiting for review.`);
  ok(res, enrichBooking(item), 'Booking created.', 201);
});

router.patch('/bookings/:bookingId/cancel', auth, (req, res) => {
  const item = bookings.find((bookingItem) => bookingItem.id === req.params.bookingId || bookingItem.bookingId === req.params.bookingId);
  if (!item || (item.userId !== req.user.id && req.user.role !== 'admin')) return res.status(404).json({ success: false, message: 'Booking not found.' });
  item.status = 'cancelled';
  item.updatedAt = now();
  persistItem('bookings', item);
  addNotification(item.userId, 'Booking cancelled', `${item.bookingId} has been cancelled.`, 'Email');
  ok(res, enrichBooking(item), 'Booking cancelled.');
});

router.get('/user/dashboard', auth, role('patient', 'admin'), (req, res) => {
  const mine = bookings.filter((item) => item.userId === req.user.id).map(enrichBooking);
  ok(res, { profile: publicUser(req.user), bookings: mine, reports: reports.filter((item) => item.userId === req.user.id), notifications: notifications.filter((item) => item.userId === req.user.id), payments: mine.map((item) => ({ id: item.id, bookingId: item.bookingId, providerName: item.provider?.name, amount: item.amount, status: item.paymentStatus, method: item.paymentMethod, date: item.createdAt })), family: req.user.family || [] });
});
router.patch('/user/profile', auth, role('patient', 'admin'), (req, res) => {
  Object.assign(req.user, Object.fromEntries(['name', 'phone', 'email'].filter((key) => req.body[key]).map((key) => [key, req.body[key]])));
  persistItem('users', req.user);
  ok(res, publicUser(req.user), 'Profile updated.');
});

router.get('/provider/dashboard', auth, role('provider', 'admin'), (req, res) => {
  const provider = providers.find((item) => item.id === (req.user.providerId || req.query.providerId || providers[0].id));
  const providerBookings = bookings.filter((item) => item.providerId === provider.id).map(enrichBooking);
  const revenue = providerBookings.filter((item) => ['confirmed', 'completed'].includes(item.status)).reduce((sum, item) => sum + item.amount, 0);
  ok(res, { provider: enrichProvider(provider), bookings: providerBookings, services: providerServices(provider.id), notifications: notifications.filter((item) => item.userId === req.user.id), reports: reports.filter((report) => providerBookings.some((item) => item.bookingId === report.bookingId)), earnings: { today: revenue, thisWeek: revenue + 4500, commissionDue: Math.round(revenue * 0.08) }, analytics: { totalBookings: providerBookings.length, pendingBookings: providerBookings.filter((item) => item.status === 'pending').length, completedBookings: providerBookings.filter((item) => item.status === 'completed').length, conversionRate: providerBookings.length ? 68 : 0 } });
});

router.patch('/provider/profile', auth, role('provider', 'admin'), (req, res) => {
  const provider = providers.find((item) => item.id === req.user.providerId) || providers[0];
  if (!provider) return res.status(404).json({ success: false, message: 'Provider not found.' });
  ['name', 'overview', 'location', 'address', 'phone', 'timings'].forEach((key) => {
    if (req.body[key] !== undefined) provider[key] = req.body[key];
  });
  provider.updatedAt = now();
  persistItem('providers', provider);
  ok(res, enrichProvider(provider), 'Storefront profile updated.');
});
router.post('/provider/services', auth, role('provider', 'admin'), (req, res) => {
  const providerId = req.user.providerId || req.body.providerId || providers[0].id;
  const item = service(id('svc'), providerId, req.body.name, req.body.category, req.body.serviceType, req.body.specialty || req.body.category, Number(req.body.price || 0), req.body.duration, req.body.preparation || 'No special preparation required.', providers.find((provider) => provider.id === providerId)?.availability || ['09:00 AM']);
  services.unshift(item);
  ok(res, item, 'Service added.', 201);
});
router.patch('/provider/services/:serviceId', auth, role('provider', 'admin'), (req, res) => {
  const item = services.find((serviceItem) => serviceItem.id === req.params.serviceId);
  if (!item) return res.status(404).json({ success: false, message: 'Service not found.' });
  Object.assign(item, req.body, req.body.price === undefined ? {} : { price: Number(req.body.price) });
  persistItem('services', item);
  ok(res, item, 'Service updated.');
});
router.patch('/provider/bookings/:bookingId/status', auth, role('provider', 'admin'), (req, res) => {
  const item = bookings.find((bookingItem) => bookingItem.id === req.params.bookingId || bookingItem.bookingId === req.params.bookingId);
  if (!item) return res.status(404).json({ success: false, message: 'Booking not found.' });
  item.status = req.body.status;
  item.updatedAt = now();
  if (req.body.deliveryNotes) item.deliveryNotes = req.body.deliveryNotes;
  if (req.body.proof) item.proof = req.body.proof;
  if (item.status === 'completed') item.completedAt = now();
  persistItem('bookings', item);
  addNotification(item.userId, 'Booking status updated', `${item.bookingId} is now ${item.status}.`, 'SMS');
  ok(res, enrichBooking(item), 'Booking updated.');
});
router.post('/provider/reports', auth, role('provider', 'admin'), (req, res) => {
  const item = bookings.find((bookingItem) => bookingItem.bookingId === req.body.bookingId || bookingItem.id === req.body.bookingId);
  if (!item) return res.status(404).json({ success: false, message: 'Booking not found.' });
  const provider = providers.find((providerItem) => providerItem.id === item.providerId);
  const report = { id: id('report'), userId: item.userId, bookingId: item.bookingId, title: req.body.title, providerName: provider?.name, status: 'Available', uploadedAt: now(), summary: req.body.summary };
  reports.unshift(report);
  addNotification(item.userId, 'Report available', `${report.title} from ${provider?.name} is ready.`, 'Email');
  ok(res, report, 'Report uploaded.', 201);
});
router.post('/provider/promotions', auth, role('provider', 'admin'), (req, res) => {
  const provider = providers.find((item) => item.id === req.user.providerId) || providers[0];
  if (!provider) return res.status(404).json({ success: false, message: 'Provider not found.' });
  const promotion = { id: id('promo'), providerId: provider.id, plan: req.body.plan || 'Featured listing', status: 'active', createdAt: now() };
  promotions.unshift(promotion);
  provider.featured = true;
  provider.promotion = { active: true, plan: promotion.plan, expiresAt: '2026-06-30' };
  persistItem('providers', provider);
  ok(res, promotion, 'Promotion activated.', 201);
});

router.post('/partner-leads', (req, res) => { const lead = { id: id('partner'), ...req.body, status: 'new', createdAt: now() }; partnerLeads.unshift(lead); ok(res, lead, 'Partner request received.', 201); });
router.post('/corporate/requests', (req, res) => { const lead = { id: id('corp-request'), ...req.body, status: 'new', createdAt: now() }; corporateRequests.unshift(lead); ok(res, lead, 'Corporate request received.', 201); });
// Resolve the company for the current corporate user. Admin can pass
// `companyId` query / body to target any company. Patient/provider users
// shouldn't reach these routes (role middleware blocks them).
function resolveCompany(req) {
  const targetId = req.user.role === 'admin'
    ? (req.query.companyId || req.body?.companyId || req.user.companyId)
    : req.user.companyId;
  if (!targetId) return null;
  return corporateCompanies.find((item) => item.id === targetId) || null;
}

router.get('/corporate/dashboard', auth, role('corporate', 'admin'), (req, res) => {
  const company = resolveCompany(req);
  if (!company) return res.status(404).json({ success: false, message: 'No company linked to this account.' });
  const emails = new Set((company.employees || []).map((item) => item.email?.toLowerCase()).filter(Boolean));
  const companyUsers = users.filter((item) => emails.has(item.email?.toLowerCase()));
  const companyBookings = bookings.filter((item) => companyUsers.some((companyUser) => companyUser.id === item.userId)).map(enrichBooking);
  ok(res, { company, bookings: companyBookings, reports: reports.filter((report) => companyBookings.some((item) => item.bookingId === report.bookingId)), analytics: { employees: (company.employees || []).length, familyMembers: (company.employees || []).reduce((sum, item) => sum + Number(item.members || 0), 0), bookings: companyBookings.length, discountPercent: company.discountPercent } });
});
router.post('/corporate/employees', auth, role('corporate', 'admin'), (req, res) => {
  const company = resolveCompany(req);
  if (!company) return res.status(404).json({ success: false, message: 'No company linked to this account.' });
  const employee = { id: id('emp'), ...req.body, status: 'invited' };
  company.employees = [employee, ...(company.employees || [])];
  persistItem('corporateCompanies', company);
  ok(res, employee, 'Employee invite generated.', 201);
});

router.post('/emergency/request', (req, res) => {
  const nearest = providers.filter((item) => item.emergency || item.ambulance || item.traumaCenter).sort((a, b) => a.distanceKm - b.distanceKm)[0];
  const request = { id: id('emergency'), ...req.body, matchedProviderId: nearest?.id, status: 'alert_sent', createdAt: now() };
  emergencyRequests.unshift(request);
  ok(res, { request, nearest: nearest ? enrichProvider(nearest) : null }, 'Emergency alert created.', 201);
});

router.get('/admin/dashboard', auth, role('admin'), (req, res) => ok(res, { providers: providers.map(enrichProvider), bookings: bookings.map(enrichBooking), users: users.map(publicUser), partnerLeads, corporateRequests, emergencyRequests, promotions, analytics: { providers: providers.length, verifiedProviders: providers.filter((item) => item.status === 'verified').length, bookings: bookings.length, revenue: bookings.reduce((sum, item) => sum + item.amount, 0), leads: partnerLeads.length + corporateRequests.length, emergencyRequests: emergencyRequests.length } }));
router.patch('/admin/providers/:providerId/status', auth, role('admin'), (req, res) => {
  const provider = providers.find((item) => item.id === req.params.providerId);
  if (!provider) return res.status(404).json({ success: false, message: 'Provider not found.' });
  provider.status = req.body.status;
  provider.verified = req.body.status === 'verified';
  persistItem('providers', provider);
  ok(res, enrichProvider(provider), 'Provider status updated.');
});

// --- Ratings & feedback (Step 24) ---
router.post('/bookings/:bookingId/rate', auth, (req, res) => {
  const item = bookings.find((b) => b.id === req.params.bookingId || b.bookingId === req.params.bookingId);
  if (!item || item.userId !== req.user.id) return res.status(404).json({ success: false, message: 'Booking not found.' });
  if (!['completed', 'confirmed'].includes(item.status)) return res.status(400).json({ success: false, message: 'You can rate only after the appointment.' });
  const rating = Math.max(1, Math.min(5, Number(req.body.rating) || 0));
  if (!rating) return res.status(400).json({ success: false, message: 'Rating 1–5 required.' });
  const review = { id: id('review'), bookingId: item.bookingId, providerId: item.providerId, userId: req.user.id, userName: req.user.name, rating, comment: String(req.body.comment || '').slice(0, 600), createdAt: now() };
  reviews.unshift(review);
  item.rated = true;
  item.userRating = rating;
  persistItem('bookings', item);
  recomputeProviderRating(item.providerId);
  const provider = providers.find((p) => p.id === item.providerId);
  if (provider) persistItem('providers', provider);
  if (provider?.ownerUserId) addNotification(provider.ownerUserId, 'New rating received', `${rating}★ from ${req.user.name} for ${item.bookingId}.`, 'Dashboard');
  ok(res, review, 'Thanks for the feedback!', 201);
});

router.get('/providers/:providerId/reviews', (req, res) => {
  ok(res, reviews.filter((item) => item.providerId === req.params.providerId && !item.hidden));
});

// --- Reminders (Step 19/20) ---
router.get('/user/reminders', auth, (req, res) => {
  const upcoming = bookings.filter((item) => item.userId === req.user.id && ['pending', 'confirmed'].includes(item.status))
    .map(enrichBooking)
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  ok(res, upcoming);
});

// --- Health Records timeline (Step under Health Records) ---
router.get('/user/health-records', auth, (req, res) => {
  const mine = bookings.filter((item) => item.userId === req.user.id).map(enrichBooking);
  const myReports = reports.filter((item) => item.userId === req.user.id);
  const myReviews = reviews.filter((item) => item.userId === req.user.id);
  const timeline = [
    ...mine.map((item) => ({ kind: 'visit', at: item.createdAt, title: item.service?.name || 'Visit', subtitle: item.provider?.name, status: item.status, ref: item.bookingId })),
    ...myReports.map((item) => ({ kind: 'report', at: item.uploadedAt, title: item.title, subtitle: item.providerName, status: item.status, ref: item.bookingId, summary: item.summary })),
    ...myReviews.map((item) => ({ kind: 'rating', at: item.createdAt, title: `Rated ${item.rating}★`, subtitle: item.comment, ref: item.bookingId })),
  ].sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  ok(res, { timeline, family: req.user.family || [] });
});

// --- Invoices / Tax (Tax & Compliance) ---
router.get('/user/invoices', auth, (req, res) => {
  const mine = invoices.filter((item) => item.userId === req.user.id).map((item) => {
    const booking = bookings.find((b) => b.bookingId === item.bookingId);
    return { ...item, booking: booking ? enrichBooking(booking) : null };
  });
  ok(res, mine);
});

router.get('/user/invoices/:bookingId', auth, (req, res) => {
  const invoice = invoices.find((item) => item.bookingId === req.params.bookingId && item.userId === req.user.id);
  if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found.' });
  const booking = bookings.find((b) => b.bookingId === invoice.bookingId);
  ok(res, { ...invoice, booking: booking ? enrichBooking(booking) : null });
});

// --- Provider settlements (Payments/Settlements) ---
router.get('/provider/settlements', auth, role('provider', 'admin'), (req, res) => {
  const provider = providers.find((p) => p.id === req.user.providerId) || providers[0];
  const completed = bookings.filter((item) => item.providerId === provider.id && ['confirmed', 'completed'].includes(item.status));
  const gross = completed.reduce((sum, item) => sum + item.amount, 0);
  const commission = Math.round(gross * 0.08);
  const tds = Math.round(gross * 0.01);
  const taxable = Math.round(gross / (1 + GST_RATE));
  const gst = gross - taxable;
  const payout = gross - commission - tds;
  ok(res, {
    summary: { gross, commission, tds, gst, taxable, payout, currency: 'INR', settlementCycle: 'T+3 business days' },
    transactions: completed.map((item) => ({ bookingId: item.bookingId, date: item.date, amount: item.amount, method: item.paymentMethod, status: item.paymentStatus, settledOn: null })),
  });
});

// --- Compare providers ---
router.get('/compare', (req, res) => {
  const ids = String(req.query.ids || '').split(',').filter(Boolean);
  ok(res, providers.filter((item) => ids.includes(item.id)).map(enrichProvider));
});

// --- Notifications log (Notifications Engine) ---
router.get('/notifications', auth, (req, res) => ok(res, notifications.filter((item) => item.userId === req.user.id)));
router.patch('/notifications/:id/read', auth, (req, res) => {
  const item = notifications.find((notification) => notification.id === req.params.id && notification.userId === req.user.id);
  if (!item) return res.status(404).json({ success: false, message: 'Not found.' });
  item.read = true;
  persistItem('notifications', item);
  ok(res, item);
});

// --- Corporate: bulk employees (CSV/paste) + share invites ---
router.post('/corporate/employees/bulk', auth, role('corporate', 'admin'), (req, res) => {
  const company = resolveCompany(req);
  if (!company) return res.status(404).json({ success: false, message: 'No company linked to this account.' });
  const rows = String(req.body.csv || '').split(/\r?\n/).map((row) => row.trim()).filter(Boolean);
  const added = [];
  const employeeList = company.employees || [];
  rows.forEach((row, index) => {
    if (index === 0 && /name/i.test(row) && /email/i.test(row)) return;
    const [name, email, phone, members] = row.split(/[,\t]/).map((cell) => (cell || '').trim());
    if (!name || !email) return;
    const employee = { id: id('emp'), name, email, phone: phone || '', members: Number(members) || 0, status: 'invited', inviteCode: `EMP${Math.floor(1000 + Math.random() * 9000)}`, inviteUrl: `${req.protocol}://${req.get('host')}/login?invite=${company.code}` };
    employeeList.unshift(employee);
    added.push(employee);
  });
  company.employees = employeeList;
  persistItem('corporateCompanies', company);
  ok(res, { added, total: company.employees.length }, `${added.length} employees added.`, 201);
});

router.post('/corporate/employees/share', auth, role('corporate', 'admin'), (req, res) => {
  const company = resolveCompany(req);
  if (!company) return res.status(404).json({ success: false, message: 'No company linked to this account.' });
  const employeeList = company.employees || [];
  const targets = Array.isArray(req.body.employeeIds) ? req.body.employeeIds : employeeList.map((employee) => employee.id);
  const channels = Array.isArray(req.body.channels) && req.body.channels.length ? req.body.channels : ['Email', 'WhatsApp'];
  const sent = [];
  employeeList.forEach((employee) => {
    if (!targets.includes(employee.id)) return;
    employee.status = 'invite_sent';
    if (!employee.inviteCode) employee.inviteCode = `EMP${Math.floor(1000 + Math.random() * 9000)}`;
    if (!employee.inviteUrl) employee.inviteUrl = `${req.protocol}://${req.get('host')}/login?invite=${company.code}`;
    channels.forEach((channel) => sent.push({ channel, to: channel === 'Email' ? employee.email : employee.phone, code: employee.inviteCode, url: employee.inviteUrl }));
  });
  persistItem('corporateCompanies', company);
  ok(res, { sent, channels }, `Invites queued via ${channels.join(', ')}.`);
});

// ─────────────────────────────────────────────────────────────────────────
// MEDIA UPLOADS — provider photos / videos / banners
// ─────────────────────────────────────────────────────────────────────────
router.post('/provider/upload', auth, role('provider', 'admin'), upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: 'File required.' });
  const provider = providers.find((item) => item.id === req.user.providerId) || providers[0];
  if (!provider) return res.status(404).json({ success: false, message: 'Provider not found.' });
  const url = publicUrl(req.file.filename, req);
  const kind = req.body.kind || 'photo'; // photo | video | banner | logo
  const asset = { id: id('media'), kind, url, originalName: req.file.originalname, mime: req.file.mimetype, size: req.file.size, uploadedAt: now() };

  if (kind === 'banner') provider.banner = asset;
  else if (kind === 'video') {
    provider.videos = [...(provider.videos || []), asset];
  } else if (kind === 'logo') provider.logo = asset;
  else {
    provider.photos = [...(provider.photos || []).filter((p) => typeof p === 'object'), asset];
  }
  provider.updatedAt = now();
  persistItem('providers', provider);
  ok(res, { provider: enrichProvider(provider), asset }, 'Asset uploaded.', 201);
});

router.delete('/provider/upload/:assetId', auth, role('provider', 'admin'), (req, res) => {
  const provider = providers.find((item) => item.id === req.user.providerId) || providers[0];
  if (!provider) return res.status(404).json({ success: false, message: 'Provider not found.' });
  const target = req.params.assetId;
  if (provider.banner?.id === target) provider.banner = null;
  if (provider.logo?.id === target) provider.logo = null;
  provider.videos = (provider.videos || []).filter((v) => v.id !== target);
  provider.photos = (provider.photos || []).filter((p) => typeof p !== 'object' || p.id !== target);
  persistItem('providers', provider);
  ok(res, enrichProvider(provider), 'Asset removed.');
});

// ─────────────────────────────────────────────────────────────────────────
// DISPUTES (PRD §8) — patient files dispute, admin resolves
// ─────────────────────────────────────────────────────────────────────────
router.post('/disputes', auth, (req, res) => {
  const item = bookings.find((b) => b.id === req.body.bookingId || b.bookingId === req.body.bookingId);
  if (!item || item.userId !== req.user.id) return res.status(404).json({ success: false, message: 'Booking not found.' });
  const dispute = {
    id: id('dispute'),
    caseNumber: `DSP${Math.floor(100000 + Math.random() * 900000)}`,
    bookingId: item.bookingId,
    userId: req.user.id,
    providerId: item.providerId,
    category: req.body.category || 'service_quality', // service_quality | billing | no_show | unprofessional | other
    severity: req.body.severity || 'normal',         // low | normal | high | urgent
    summary: String(req.body.summary || '').slice(0, 1000),
    evidence: Array.isArray(req.body.evidence) ? req.body.evidence : [],
    status: 'open',                                   // open | in_review | resolved | rejected
    timeline: [{ at: now(), actor: req.user.name, label: 'Dispute filed', note: req.body.summary }],
    createdAt: now(),
    updatedAt: now(),
  };
  disputes.unshift(dispute);
  // Notify provider + admin
  const provider = providers.find((p) => p.id === item.providerId);
  if (provider?.ownerUserId) addNotification(provider.ownerUserId, 'New dispute filed', `Case ${dispute.caseNumber} on booking ${item.bookingId}.`, 'Email');
  const admin = users.find((u) => u.role === 'admin');
  if (admin) addNotification(admin.id, 'Dispute requires review', `Case ${dispute.caseNumber} (${dispute.severity}).`, 'Dashboard');
  addNotification(req.user.id, 'Dispute received', `${dispute.caseNumber} is in our queue. Average resolution time: 48 hours.`, 'WhatsApp');
  ok(res, dispute, 'Dispute filed.', 201);
});

router.get('/user/disputes', auth, (req, res) => ok(res, disputes.filter((d) => d.userId === req.user.id)));

router.get('/admin/disputes', auth, role('admin'), (req, res) => {
  ok(res, disputes.map((d) => ({
    ...d,
    user: users.find((u) => u.id === d.userId)?.name,
    provider: providers.find((p) => p.id === d.providerId)?.name,
    booking: bookings.find((b) => b.bookingId === d.bookingId),
  })));
});

router.patch('/admin/disputes/:id', auth, role('admin'), (req, res) => {
  const item = disputes.find((d) => d.id === req.params.id || d.caseNumber === req.params.id);
  if (!item) return res.status(404).json({ success: false, message: 'Dispute not found.' });
  if (req.body.status) item.status = req.body.status;
  if (req.body.resolution) item.resolution = req.body.resolution;
  if (req.body.refundAmount !== undefined) item.refundAmount = Number(req.body.refundAmount) || 0;
  item.timeline = [...(item.timeline || []), { at: now(), actor: req.user.name, label: `Status → ${item.status}`, note: req.body.note || req.body.resolution || '' }];
  item.updatedAt = now();
  persistItem('disputes', item);
  addNotification(item.userId, 'Dispute updated', `${item.caseNumber} is now ${item.status}.`, 'Email');
  const provider = providers.find((p) => p.id === item.providerId);
  if (provider?.ownerUserId) addNotification(provider.ownerUserId, 'Dispute updated', `${item.caseNumber} is now ${item.status}.`, 'Email');
  ok(res, item, 'Dispute updated.');
});

// ─────────────────────────────────────────────────────────────────────────
// SUBSCRIPTIONS (PRD §9) — recurring billing for providers/corporates
// ─────────────────────────────────────────────────────────────────────────
router.get('/subscriptions/plans', (req, res) => {
  const filtered = req.query.role ? SUBSCRIPTION_PLANS.filter((p) => p.role === req.query.role) : SUBSCRIPTION_PLANS;
  ok(res, filtered);
});

router.post('/subscriptions/subscribe', auth, role('provider', 'corporate', 'admin'), (req, res) => {
  const plan = SUBSCRIPTION_PLANS.find((p) => p.id === req.body.planId);
  if (!plan) return res.status(404).json({ success: false, message: 'Plan not found.' });
  if (plan.role !== req.user.role && req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Plan not available for this role.' });

  // Cancel any existing active subscription for this user
  subscriptions.forEach((s) => {
    if (s.userId === req.user.id && s.status === 'active') {
      s.status = 'cancelled';
      persistItem('subscriptions', s);
    }
  });

  const startsAt = new Date();
  const renewsAt = new Date(startsAt); renewsAt.setMonth(renewsAt.getMonth() + 1);
  const sub = {
    id: id('sub'),
    subscriptionNumber: `SUB${Math.floor(100000 + Math.random() * 900000)}`,
    userId: req.user.id,
    planId: plan.id,
    planName: plan.name,
    role: plan.role,
    priceMonthly: plan.priceMonthly,
    paymentMethod: req.body.paymentMethod || 'UPI',
    status: 'active',
    startsAt: startsAt.toISOString(),
    renewsAt: renewsAt.toISOString(),
    cancelAtPeriodEnd: false,
    invoices: [{ id: id('subinv'), invoiceNumber: `INVSUB-${Date.now().toString(36)}`, amount: plan.priceMonthly, paidAt: now(), method: req.body.paymentMethod || 'UPI', status: 'paid' }],
  };
  subscriptions.unshift(sub);

  // Apply plan benefits
  if (plan.role === 'provider' && req.user.providerId) {
    const provider = providers.find((p) => p.id === req.user.providerId);
    if (provider) {
      provider.commissionPercent = plan.commissionPercent;
      provider.subscriptionTier = plan.id;
      if (plan.id !== 'plan-provider-basic') provider.featured = true;
      persistItem('providers', provider);
    }
  }
  if (plan.role === 'corporate' && req.user.companyId) {
    const company = corporateCompanies.find((c) => c.id === req.user.companyId);
    if (company) {
      company.plan = plan.name;
      company.subscriptionTier = plan.id;
      persistItem('corporateCompanies', company);
    }
  }

  addNotification(req.user.id, 'Subscription activated', `Welcome to ${plan.name}. Renews on ${renewsAt.toDateString()}.`, 'Email');
  ok(res, sub, 'Subscription activated.', 201);
});

router.get('/subscriptions/me', auth, (req, res) => {
  const mine = subscriptions.filter((s) => s.userId === req.user.id).sort((a, b) => (b.startsAt || '').localeCompare(a.startsAt || ''));
  ok(res, mine);
});

router.patch('/subscriptions/:id/cancel', auth, (req, res) => {
  const sub = subscriptions.find((s) => s.id === req.params.id || s.subscriptionNumber === req.params.id);
  if (!sub || (sub.userId !== req.user.id && req.user.role !== 'admin')) return res.status(404).json({ success: false, message: 'Subscription not found.' });
  if (req.body.immediate) {
    sub.status = 'cancelled';
    sub.cancelledAt = now();
  } else {
    sub.cancelAtPeriodEnd = true;
  }
  persistItem('subscriptions', sub);
  addNotification(sub.userId, 'Subscription cancellation', sub.cancelAtPeriodEnd ? `${sub.planName} will end on ${sub.renewsAt.slice(0, 10)}.` : `${sub.planName} cancelled immediately.`, 'Email');
  ok(res, sub, 'Subscription updated.');
});

// Renewal scheduler — runs hourly
function renewSubscriptions() {
  const today = Date.now();
  subscriptions.forEach((sub) => {
    if (sub.status !== 'active') return;
    if (Date.parse(sub.renewsAt) <= today) {
      if (sub.cancelAtPeriodEnd) {
        sub.status = 'expired';
        persistItem('subscriptions', sub);
        addNotification(sub.userId, 'Subscription ended', `${sub.planName} ended. Re-subscribe anytime.`, 'Email');
      } else {
        const next = new Date(sub.renewsAt); next.setMonth(next.getMonth() + 1);
        sub.renewsAt = next.toISOString();
        sub.invoices.unshift({ id: id('subinv'), invoiceNumber: `INVSUB-${Date.now().toString(36)}`, amount: sub.priceMonthly, paidAt: now(), method: sub.paymentMethod, status: 'paid' });
        persistItem('subscriptions', sub);
        addNotification(sub.userId, 'Subscription renewed', `₹${sub.priceMonthly} charged. Next renewal ${next.toDateString()}.`, 'Email');
      }
    }
  });
}
setInterval(renewSubscriptions, 60 * 60 * 1000);

// ─────────────────────────────────────────────────────────────────────────
// AD PLACEMENTS — banner ads + video tour purchases (PRD §6.5)
// ─────────────────────────────────────────────────────────────────────────
router.get('/ads/placements', (req, res) => ok(res, AD_PLACEMENTS));

router.post('/provider/ads', auth, role('provider', 'admin'), upload.single('creative'), (req, res) => {
  const placement = AD_PLACEMENTS.find((p) => p.id === req.body.placementId);
  if (!placement) return res.status(404).json({ success: false, message: 'Placement not found.' });
  const provider = providers.find((p) => p.id === req.user.providerId) || providers[0];
  if (!provider) return res.status(404).json({ success: false, message: 'Provider not found.' });
  const days = Math.max(1, Number(req.body.days) || 7);
  const startsAt = new Date(req.body.startsAt || Date.now());
  const endsAt = new Date(startsAt); endsAt.setDate(endsAt.getDate() + days);
  const total = placement.pricePerDay * days;
  const ad = {
    id: id('ad'),
    adNumber: `AD${Math.floor(100000 + Math.random() * 900000)}`,
    providerId: provider.id,
    placementId: placement.id,
    placementName: placement.name,
    surface: placement.surface,
    headline: req.body.headline || provider.name,
    body: req.body.body || provider.overview || '',
    ctaText: req.body.ctaText || 'Book now',
    ctaUrl: req.body.ctaUrl || `/providers/${provider.id}`,
    creativeUrl: req.file ? publicUrl(req.file.filename, req) : (req.body.creativeUrl || provider.banner?.url || null),
    days,
    pricePerDay: placement.pricePerDay,
    total,
    paymentMethod: req.body.paymentMethod || 'UPI',
    paymentStatus: 'paid',
    status: 'active',
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    impressions: 0,
    clicks: 0,
    createdAt: now(),
  };
  ads.unshift(ad);
  addNotification(req.user.id, 'Ad campaign live', `${ad.adNumber} (${placement.name}) running until ${endsAt.toDateString()}.`, 'Email');
  ok(res, ad, 'Ad activated.', 201);
});

router.get('/provider/ads', auth, role('provider', 'admin'), (req, res) => {
  const providerId = req.user.providerId || (req.user.role === 'admin' ? null : null);
  const list = providerId ? ads.filter((a) => a.providerId === providerId) : ads;
  ok(res, list);
});

router.patch('/provider/ads/:id/cancel', auth, role('provider', 'admin'), (req, res) => {
  const ad = ads.find((a) => a.id === req.params.id || a.adNumber === req.params.id);
  if (!ad) return res.status(404).json({ success: false, message: 'Ad not found.' });
  ad.status = 'cancelled';
  persistItem('ads', ad);
  ok(res, ad, 'Ad cancelled.');
});

// Public: list active ads to render on storefront/home/search/category pages.
// Bumps `impressions` on each live ad; debounced flush picks up the change.
router.get('/ads/active', (req, res) => {
  const surface = String(req.query.surface || '').toLowerCase();
  const placement = String(req.query.placement || '').toLowerCase();
  const today = Date.now();
  const live = ads
    .filter((a) => a.status === 'active' && Date.parse(a.startsAt) <= today && Date.parse(a.endsAt) >= today)
    .filter((a) => !surface || a.surface === surface)
    .filter((a) => !placement || a.placementId === placement);
  // Increment impressions and persist via touch (debounced — every 150ms one flush)
  live.forEach((ad) => { ad.impressions = (ad.impressions || 0) + 1; });
  if (live.length) touch('ads');
  const enriched = live.map((ad) => {
    const provider = providers.find((p) => p.id === ad.providerId);
    return { ...ad, providerName: provider?.name, providerLocation: provider?.location, providerRating: provider?.rating };
  });
  ok(res, enriched);
});

router.post('/ads/:id/click', (req, res) => {
  const ad = ads.find((a) => a.id === req.params.id || a.adNumber === req.params.id);
  if (!ad) return res.status(404).json({ success: false, message: 'Ad not found.' });
  ad.clicks = (ad.clicks || 0) + 1;
  persistItem('ads', ad);
  adClicks.unshift({ id: id('click'), adId: ad.id, at: now(), userAgent: req.headers['user-agent'] || '' });
  ok(res, { ok: true, ctaUrl: ad.ctaUrl });
});

router.get('/admin/ads', auth, role('admin'), (req, res) => {
  ok(res, ads.map((a) => ({ ...a, provider: providers.find((p) => p.id === a.providerId)?.name })));
});

// ─────────────────────────────────────────────────────────────────────────
// HEALTH CAMPS — corporates request on-site camps; admin approves & schedules
// ─────────────────────────────────────────────────────────────────────────
router.post('/corporate/camps', auth, role('corporate', 'admin'), (req, res) => {
  const company = resolveCompany(req);
  if (!company) return res.status(404).json({ success: false, message: 'No company linked to this account.' });
  const camp = {
    id: id('camp'),
    campNumber: `CMP${Math.floor(100000 + Math.random() * 900000)}`,
    companyId: company.id,
    companyName: company.name,
    requestedBy: req.user.name,
    type: req.body.type || 'health_check',  // health_check | vaccination | wellness_screening | mental_health
    location: req.body.location || '',
    expectedAttendees: Number(req.body.expectedAttendees) || 0,
    preferredDates: Array.isArray(req.body.preferredDates) ? req.body.preferredDates : [req.body.preferredDate].filter(Boolean),
    services: Array.isArray(req.body.services) ? req.body.services : [],
    notes: String(req.body.notes || '').slice(0, 1000),
    status: 'requested',                    // requested | scheduled | completed | cancelled
    scheduledAt: null,
    providerId: null,
    timeline: [{ at: now(), actor: req.user.name, label: 'Camp requested', note: req.body.notes || '' }],
    createdAt: now(),
  };
  healthCamps.unshift(camp);
  addNotification(req.user.id, 'Camp request received', `${camp.campNumber} is in our queue. We will revert with a quote in 24h.`, 'Email');
  const admin = users.find((u) => u.role === 'admin');
  if (admin) addNotification(admin.id, 'New camp request', `${camp.campNumber} from ${company.name} (${camp.expectedAttendees} attendees).`, 'Dashboard');
  ok(res, camp, 'Camp request submitted.', 201);
});

router.get('/corporate/camps', auth, role('corporate', 'admin'), (req, res) => {
  if (req.user.role === 'admin') return ok(res, [...healthCamps]);
  const company = resolveCompany(req);
  if (!company) return ok(res, []);
  ok(res, healthCamps.filter((c) => c.companyId === company.id));
});

router.patch('/admin/camps/:id', auth, role('admin'), (req, res) => {
  const camp = healthCamps.find((c) => c.id === req.params.id || c.campNumber === req.params.id);
  if (!camp) return res.status(404).json({ success: false, message: 'Camp not found.' });
  if (req.body.status) camp.status = req.body.status;
  if (req.body.scheduledAt) camp.scheduledAt = req.body.scheduledAt;
  if (req.body.providerId) camp.providerId = req.body.providerId;
  camp.timeline = [...(camp.timeline || []), { at: now(), actor: req.user.name, label: `Status → ${camp.status}`, note: req.body.note || '' }];
  persistItem('healthCamps', camp);
  // notify the corporate user
  const corpUser = users.find((u) => u.companyId === camp.companyId);
  if (corpUser) addNotification(corpUser.id, 'Camp update', `${camp.campNumber} is now ${camp.status}${camp.scheduledAt ? ` for ${camp.scheduledAt}` : ''}.`, 'Email');
  ok(res, camp, 'Camp updated.');
});

// ─────────────────────────────────────────────────────────────────────────
// REVIEWS MODERATION (admin) — hide / restore reviews (PRD §8 content moderation)
// ─────────────────────────────────────────────────────────────────────────
router.get('/admin/reviews', auth, role('admin'), (req, res) => {
  ok(res, reviews.map((r) => ({
    ...r,
    provider: providers.find((p) => p.id === r.providerId)?.name,
  })));
});

router.patch('/admin/reviews/:id/hide', auth, role('admin'), (req, res) => {
  const r = reviews.find((x) => x.id === req.params.id);
  if (!r) return res.status(404).json({ success: false, message: 'Review not found.' });
  r.hidden = true;
  r.hiddenAt = now();
  r.hiddenReason = String(req.body.reason || '').slice(0, 500);
  persistItem('reviews', r);
  recomputeProviderRating(r.providerId);
  const provider = providers.find((p) => p.id === r.providerId);
  if (provider) persistItem('providers', provider);
  ok(res, r, 'Review hidden.');
});

router.patch('/admin/reviews/:id/restore', auth, role('admin'), (req, res) => {
  const r = reviews.find((x) => x.id === req.params.id);
  if (!r) return res.status(404).json({ success: false, message: 'Review not found.' });
  r.hidden = false;
  delete r.hiddenAt;
  delete r.hiddenReason;
  persistItem('reviews', r);
  recomputeProviderRating(r.providerId);
  const provider = providers.find((p) => p.id === r.providerId);
  if (provider) persistItem('providers', provider);
  ok(res, r, 'Review restored.');
});

router.delete('/admin/reviews/:id', auth, role('admin'), (req, res) => {
  const idx = reviews.findIndex((x) => x.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Review not found.' });
  const removed = reviews.splice(idx, 1)[0]; // proxy splice triggers deleteOne
  recomputeProviderRating(removed.providerId);
  const provider = providers.find((p) => p.id === removed.providerId);
  if (provider) persistItem('providers', provider);
  ok(res, removed, 'Review deleted.');
});

export default router;
