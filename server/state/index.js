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
import { connectMongo } from "../db/mongo.js";
import { makeStore, persistItem } from "../db/store.js";
import { hashPassword, isHashed } from "../utils/auth.js";
import { now } from "../helpers/ids.js";
import { seedFlags } from "../helpers/flags.js";
import { SUBSCRIPTION_PLANS, AD_PLACEMENTS } from "../helpers/constants.js";

const db = await connectMongo();

// ── constructors ────────────────────────────────────────────────────────
export function service(
  id,
  providerId,
  name,
  category,
  serviceType,
  specialty,
  price,
  duration,
  preparation,
  availability,
) {
  return {
    id,
    providerId,
    name,
    category,
    serviceType,
    specialty,
    price,
    duration,
    preparation,
    availability,
    active: true,
  };
}
export function user(id, role, name, phone, email, password, extra = {}) {
  return { id, role, name, phone, email, password, createdAt: now(), ...extra };
}
function booking(
  id,
  bookingId,
  userId,
  providerId,
  serviceId,
  date,
  slot,
  status,
  amount,
  usersStore,
) {
  const u = usersStore?.find((item) => item.id === userId);
  return {
    id,
    bookingId,
    userId,
    providerId,
    serviceId,
    date,
    slot,
    patient: {
      name: u?.name || "Patient",
      phone: u?.phone || "",
      email: u?.email || "",
    },
    amount,
    discount: 0,
    paymentMethod: "UPI",
    paymentStatus: amount ? "paid" : "not_required",
    status,
    createdAt: now(),
    updatedAt: now(),
  };
}

// The ONLY seeded account, in EVERY environment: a single Super Admin from env
// (locked role model Q1: "Super Admin seeded directly in the DB"). No other
// account is ever seeded — providers, corporates and patients are created via
// real onboarding. No default password ships, and there are no demo logins.
// FAIL FAST: if ADMIN_EMAIL/ADMIN_PASSWORD are unset we THROW rather than boot
// a server with zero admin accounts (permanently locked out of admin routes).
// The boot migration hashes the plaintext ADMIN_PASSWORD on first load.
function superAdminSeed() {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  if (!email || !password) {
    throw new Error(
      "[seed] ADMIN_EMAIL and ADMIN_PASSWORD are required to provision the Super Admin. " +
        "Refusing to boot with zero admin accounts (the system would be locked out of all admin routes). " +
        "Set both env vars.",
    );
  }
  return [
    user(
      "admin-root",
      "admin",
      "Hospitra Super Admin",
      process.env.ADMIN_PHONE || "",
      email,
      password,
    ),
  ];
}

const SEED_USERS = superAdminSeed();

// ── stores ──────────────────────────────────────────────────────────────
// Production launch starts empty: every collection fills via real onboarding
// (KYC) and live activity under the env-seeded Super Admin. The ONLY seeded
// record anywhere is that Super Admin (SEED_USERS) — the DB is the single
// source of truth. No demo providers, companies, bookings or discount codes.

// Order matters for cross-references (e.g. seed bookings reference users).
export const providers = await makeStore({
  db,
  name: "providers",
  seed: [],
});
export const services = await makeStore({
  db,
  name: "services",
  seed: [],
});
export const users = await makeStore({ db, name: "users", seed: SEED_USERS });
export const bookings = await makeStore({ db, name: "bookings", seed: [] });
export const reports = await makeStore({
  db,
  name: "reports",
  seed: [],
});
export const notifications = await makeStore({
  db,
  name: "notifications",
  seed: [],
});
export const partnerLeads = await makeStore({
  db,
  name: "partnerLeads",
  seed: [],
});
export const corporateRequests = await makeStore({
  db,
  name: "corporateRequests",
  seed: [],
});
export const emergencyRequests = await makeStore({
  db,
  name: "emergencyRequests",
  seed: [],
});
export const promotions = await makeStore({ db, name: "promotions", seed: [] });
export const invoices = await makeStore({ db, name: "invoices", seed: [] });
export const reviews = await makeStore({ db, name: "reviews", seed: [] });
export const corporateCompanies = await makeStore({
  db,
  name: "corporateCompanies",
  seed: [],
});
export const disputes = await makeStore({ db, name: "disputes", seed: [] });
export const subscriptions = await makeStore({
  db,
  name: "subscriptions",
  seed: [],
});
export const ads = await makeStore({ db, name: "ads", seed: [] });
export const adClicks = await makeStore({ db, name: "adClicks", seed: [] });
export const healthCamps = await makeStore({
  db,
  name: "healthCamps",
  seed: [],
});
export const kycDocuments = await makeStore({
  db,
  name: "kycDocuments",
  seed: [],
});
export const chatThreads = await makeStore({
  db,
  name: "chatThreads",
  seed: [],
});
export const chatMessages = await makeStore({
  db,
  name: "chatMessages",
  seed: [],
});
export const dpdpDeletionRequests = await makeStore({
  db,
  name: "dpdpDeletionRequests",
  seed: [],
});
export const b2bPipelines = await makeStore({
  db,
  name: "b2bPipelines",
  seed: [],
});

// Feature flags are infrastructure, not demo content — they ship in EVERY
// environment so the kill-switch surface exists in production from day one.
// Seeded from the canonical FLAG_DEFINITIONS; admin flips persist over the top.
export const featureFlags = await makeStore({
  db,
  name: "featureFlags",
  seed: seedFlags(),
});
export const featureFlagAudit = await makeStore({
  db,
  name: "featureFlagAudit",
  seed: [],
});

// DPDP §6 consent records (proof-of-consent). Keyed by subjectId — either a
// user id or an `anon:<id>` for first-visit (pre-login) banner decisions.
export const consents = await makeStore({ db, name: "consents", seed: [] });

// Payment orders + processed webhook events (idempotency). Payment writes use
// persistItem (immediate), never the debounced proxy — see helpers/payments.js.
export const paymentOrders = await makeStore({
  db,
  name: "paymentOrders",
  seed: [],
});
export const paymentEvents = await makeStore({
  db,
  name: "paymentEvents",
  seed: [],
});

// Insurance policy wallet (DISPLAY shell). PHI (DPDP §11) — policyNumber is
// masked on read and should be field-encrypted at rest in production.
export const insurancePolicies = await makeStore({
  db,
  name: "insurancePolicies",
  seed: [],
});

// Provider-built service bundles. Each references the provider's own services
// and carries a bundle price; `universalPackageId` (when set) maps it to an
// admin-defined universal package, making it corporate-eligible.
export const packages = await makeStore({ db, name: "packages", seed: [] });

// Admin-defined universal package catalog (Note 3). Providers opt their packages
// into one of these; corporate employees may only book universal-eligible ones.
export const universalPackages = await makeStore({ db, name: "universalPackages", seed: [] });

// Super Admin (Hospitra) centralised slot templates (ENH-4). Each template
// defines a start/end window + slot duration; the booking engine auto-generates
// the individual slot times. Providers manage availability against these master
// templates (block days/slots) but do not invent new slot structures.
export const slotTemplates = await makeStore({ db, name: "slotTemplates", seed: [] });

// Append-only audit trail for PHI/auth write paths (DPDP §8). Actor + action +
// entity id only — never secrets/PII. See helpers/audit.js.
export const auditLog = await makeStore({ db, name: "auditLog", seed: [] });

// Admin-editable platform configuration (single doc). Seeded from the code
// constants on first boot; after that the stored values are authoritative —
// subscription plans and ad placements are edited from the admin Configs panel.
export const platformConfigs = await makeStore({
  db,
  name: "platformConfigs",
  seed: [{ id: "platform", subscriptionPlans: SUBSCRIPTION_PLANS, adPlacements: AD_PLACEMENTS }],
});

// ── one-time boot migration ──────────────────────────────────────────────
// Runs once on import. Hashes the env-seeded Super Admin's plaintext password
// on first boot (and any other legacy plaintext password still in the DB).
await (async () => {
  for (const u of users) {
    if (u.password && !isHashed(u.password)) {
      try {
        u.password = await hashPassword(u.password);
        // MUST await: if this never lands, the next boot re-hashes the already
        // hashed password → double-hash → verifyPassword fails → admin lockout.
        await persistItem("users", u);
      } catch (err) {
        console.warn("[auth-migrate] could not rehash user", u.id, err.message);
      }
    }
  }
})();
