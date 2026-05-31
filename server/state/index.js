// ═════════════════════════════════════════════════════════════════════════
// state/index.js — single source of truth for every collection.
//
// TeleOpd analogue: models/ directory. We use the same write-through proxy
// pattern (db/store.js) so route handlers can mutate arrays directly and
// changes auto-flush to MongoDB. If Mongo is unreachable, the proxies fall
// back to in-memory only — tests run with no Mongo, this is by design.
//
// IMPORTANT: this module performs top-level awaits (connectMongo + per-store
// seed reads). ES module imports are hoisted, so anything that imports from
// here will block until every store is initialised — that's what we want.
// ═════════════════════════════════════════════════════════════════════════
import { connectMongo } from '../db/mongo.js';
import { makeStore, persistItem } from '../db/store.js';
import { hashPassword, isHashed } from '../utils/auth.js';
import { now } from '../helpers/ids.js';
import { seedFlags } from '../helpers/flags.js';

const isProduction = process.env.NODE_ENV === 'production';

const db = await connectMongo();

// ── constructors ────────────────────────────────────────────────────────
export function service(id, providerId, name, category, serviceType, specialty, price, duration, preparation, availability) {
  return { id, providerId, name, category, serviceType, specialty, price, duration, preparation, availability, active: true };
}
export function user(id, role, name, phone, email, password, extra = {}) {
  return { id, role, name, phone, email, password, createdAt: now(), ...extra };
}
function booking(id, bookingId, userId, providerId, serviceId, date, slot, status, amount, usersStore) {
  const u = usersStore?.find((item) => item.id === userId);
  return { id, bookingId, userId, providerId, serviceId, date, slot, patient: { name: u?.name || 'Patient', phone: u?.phone || '', email: u?.email || '' }, amount, discount: 0, paymentMethod: 'UPI', paymentStatus: amount ? 'paid' : 'not_required', status, createdAt: now(), updatedAt: now() };
}

// ── seed data ───────────────────────────────────────────────────────────
const SEED_PROVIDERS = [
  {
    id: 'provider-city-hospital',
    ownerUserId: 'provider-user-demo',
    name: 'Bangalore City Hospital',
    type: 'hospital',
    status: 'verified',
    location: 'Indiranagar, Bangalore',
    area: 'Indiranagar',
    lat: 12.9719,
    lng: 77.6412,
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
      { id: 'doc-smith', name: 'Dr. Arjun Smith', specialty: 'Cardiology', experience: '14 years', fee: 800, rating: 4.9, nmcRegistration: 'KA/12345/2012' },
      { id: 'doc-meera', name: 'Dr. Meera Nair', specialty: 'General Medicine', experience: '11 years', fee: 650, rating: 4.7, nmcRegistration: 'KA/23456/2015' },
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
    lat: 12.9352,
    lng: 77.6245,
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
    lat: 12.9116,
    lng: 77.6473,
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
      { id: 'doc-riya', name: 'Dr. Riya Kapoor', specialty: 'Pediatrics', experience: '9 years', fee: 600, rating: 4.8, nmcRegistration: 'KA/34567/2017' },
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
    lat: 12.9698,
    lng: 77.7499,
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
    doctors: [{ id: 'doc-vikram', name: 'Dr. Vikram Shah', specialty: 'Emergency', experience: '16 years', fee: 950, rating: 4.7, nmcRegistration: 'KA/45678/2010' }],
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

// Demo accounts — DEV/TEST ONLY. The shared 'password123' is a known-credential
// risk, so these are never seeded in production (gated into SEED_USERS below).
// The boot migration bcrypt-hashes the plaintext on first load.
const DEMO_USERS = [
  user('user-demo', 'patient', 'John Doe', '+91 9876543210', 'patient@hospitra.com', 'password123', { family: [{ id: 'family-1', name: 'Asha Doe', relation: 'Mother', age: 58 }], corporateCode: 'CORP30' }),
  user('provider-user-demo', 'provider', 'City Hospital Admin', '+91 9000000001', 'provider@hospitra.com', 'password123', { providerId: 'provider-city-hospital' }),
  user('corporate-user-demo', 'corporate', 'Acme HR Admin', '+91 9000000002', 'corporate@hospitra.com', 'password123', { companyId: 'corp-acme' }),
  user('admin-demo', 'admin', 'Hospitra Admin', '+91 9000000003', 'admin@hospitra.com', 'password123'),
];

// Production seeds exactly one Super Admin, from env (locked role model Q1:
// "Super Admin seeded directly in the DB"). No default password ever ships.
// FAIL FAST: if ADMIN_EMAIL/ADMIN_PASSWORD are unset in production we THROW
// rather than boot a healthy-looking server with zero admin accounts (which
// would be permanently locked out of every admin route). The boot migration
// hashes the plaintext ADMIN_PASSWORD on first load.
function productionAdminSeed() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  if (!email || !password) {
    throw new Error(
      '[seed] NODE_ENV=production requires ADMIN_EMAIL and ADMIN_PASSWORD to provision the Super Admin. '
      + 'Refusing to boot with zero admin accounts (the system would be locked out of all admin routes). '
      + 'Set both env vars and redeploy.',
    );
  }
  return [user('admin-root', 'admin', 'Hospitra Super Admin', process.env.ADMIN_PHONE || '', email, password)];
}

const SEED_USERS = isProduction ? productionAdminSeed() : DEMO_USERS;

const SEED_NOTIFICATIONS = [
  { id: 'notif-1', userId: 'user-demo', channel: 'WhatsApp', title: 'Booking confirmed', message: 'Your cardiology appointment is confirmed.', read: false, createdAt: now() },
  { id: 'notif-2', userId: 'provider-user-demo', channel: 'Dashboard', title: 'New booking', message: 'HSP123456 is confirmed.', read: false, createdAt: now() },
];

const SEED_REPORTS = [{ id: 'report-1', userId: 'user-demo', bookingId: 'HSP654321', title: 'Complete Blood Count', providerName: 'GreenLine Diagnostics', status: 'Available', uploadedAt: now(), summary: 'CBC report is ready to view and download.' }];
const SEED_CORP_COMPANIES = [{ id: 'corp-acme', name: 'Acme Technologies', code: 'CORP30', discountPercent: 30, plan: 'Annual wellness + diagnostics', employees: [{ id: 'emp-1', name: 'John Doe', email: 'patient@hospitra.com', phone: '+91 9876543210', members: 2, status: 'active' }] }];

// ── stores ──────────────────────────────────────────────────────────────
// Demo content (fake hospitals, the Acme discount company, sample bookings) is
// dev/test only — a production launch starts empty and fills via real
// onboarding (KYC) under the env-seeded Super Admin. This keeps placeholder
// providers and live discount codes out of a fresh production deployment.
// Users are gated separately (SEED_USERS), since prod still needs the admin.
const seedOrEmpty = (rows) => (isProduction ? [] : rows);

// Order matters for cross-references (e.g. seed bookings reference users).
export const providers          = await makeStore({ db, name: 'providers',           seed: seedOrEmpty(SEED_PROVIDERS) });
export const services           = await makeStore({ db, name: 'services',            seed: seedOrEmpty(SEED_SERVICES) });
export const users              = await makeStore({ db, name: 'users',               seed: SEED_USERS });
export const bookings           = await makeStore({ db, name: 'bookings',            seed: seedOrEmpty([
  booking('booking-seed-1', 'HSP123456', 'user-demo', 'provider-city-hospital', 'svc-cardio-consult', '2026-05-08', '10:00 AM', 'confirmed', 800, users),
  booking('booking-seed-2', 'HSP654321', 'user-demo', 'provider-green-diagnostics', 'svc-cbc', '2026-05-10', '07:00 AM', 'completed', 350, users),
]) });
export const reports             = await makeStore({ db, name: 'reports',              seed: seedOrEmpty(SEED_REPORTS) });
export const notifications       = await makeStore({ db, name: 'notifications',        seed: seedOrEmpty(SEED_NOTIFICATIONS) });
export const partnerLeads        = await makeStore({ db, name: 'partnerLeads',         seed: [] });
export const corporateRequests   = await makeStore({ db, name: 'corporateRequests',    seed: [] });
export const emergencyRequests   = await makeStore({ db, name: 'emergencyRequests',    seed: [] });
export const promotions          = await makeStore({ db, name: 'promotions',           seed: [] });
export const invoices            = await makeStore({ db, name: 'invoices',             seed: [] });
export const reviews             = await makeStore({ db, name: 'reviews',              seed: [] });
export const corporateCompanies  = await makeStore({ db, name: 'corporateCompanies',   seed: seedOrEmpty(SEED_CORP_COMPANIES) });
export const disputes            = await makeStore({ db, name: 'disputes',             seed: [] });
export const subscriptions       = await makeStore({ db, name: 'subscriptions',        seed: [] });
export const ads                 = await makeStore({ db, name: 'ads',                  seed: [] });
export const adClicks            = await makeStore({ db, name: 'adClicks',             seed: [] });
export const healthCamps         = await makeStore({ db, name: 'healthCamps',          seed: [] });
export const kycDocuments        = await makeStore({ db, name: 'kycDocuments',         seed: [] });
export const chatThreads         = await makeStore({ db, name: 'chatThreads',          seed: [] });
export const chatMessages        = await makeStore({ db, name: 'chatMessages',         seed: [] });
export const dpdpDeletionRequests = await makeStore({ db, name: 'dpdpDeletionRequests', seed: [] });
export const b2bPipelines        = await makeStore({ db, name: 'b2bPipelines',         seed: [] });

// Feature flags are infrastructure, not demo content — they ship in EVERY
// environment so the kill-switch surface exists in production from day one.
// Seeded from the canonical FLAG_DEFINITIONS; admin flips persist over the top.
export const featureFlags        = await makeStore({ db, name: 'featureFlags',         seed: seedFlags() });
export const featureFlagAudit    = await makeStore({ db, name: 'featureFlagAudit',     seed: [] });

// DPDP §6 consent records (proof-of-consent). Keyed by subjectId — either a
// user id or an `anon:<id>` for first-visit (pre-login) banner decisions.
export const consents            = await makeStore({ db, name: 'consents',             seed: [] });

// Payment orders + processed webhook events (idempotency). Payment writes use
// persistItem (immediate), never the debounced proxy — see helpers/payments.js.
export const paymentOrders       = await makeStore({ db, name: 'paymentOrders',        seed: [] });
export const paymentEvents       = await makeStore({ db, name: 'paymentEvents',        seed: [] });

// Insurance policy wallet (DISPLAY shell). PHI (DPDP §11) — policyNumber is
// masked on read and should be field-encrypted at rest in production.
export const insurancePolicies   = await makeStore({ db, name: 'insurancePolicies',    seed: [] });

// Append-only audit trail for PHI/auth write paths (DPDP §8). Actor + action +
// entity id only — never secrets/PII. See helpers/audit.js.
export const auditLog            = await makeStore({ db, name: 'auditLog',              seed: [] });

// ── seed exposed for migrations only (not for general route use) ────────
export { SEED_PROVIDERS };

// ── one-time boot migrations ────────────────────────────────────────────
// Runs once on import. Rehashes any legacy plaintext passwords + backfills
// provider lat/lng so the SOS map has real coordinates even for Mongo data
// seeded before the lat/lng fields existed.
await (async () => {
  for (const u of users) {
    if (u.password && !isHashed(u.password)) {
      try {
        u.password = await hashPassword(u.password);
        // MUST await: if this never lands, the next boot re-hashes the already
        // hashed password → double-hash → verifyPassword fails → admin lockout.
        await persistItem('users', u);
      } catch (err) {
        console.warn('[auth-migrate] could not rehash user', u.id, err.message);
      }
    }
  }
  for (const p of providers) {
    const seed = SEED_PROVIDERS.find((s) => s.id === p.id);
    if (seed && (p.lat == null || p.lng == null) && seed.lat && seed.lng) {
      p.lat = seed.lat;
      p.lng = seed.lng;
      await persistItem('providers', p);
    }
  }
})();
