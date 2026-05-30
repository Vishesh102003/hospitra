// Feature-flag (kill-switch) registry.
//
// The 3-week launch ships several surfaces "dark" — built, tested and deployed
// but inactive — and flips them on as vendor / legal dependencies clear
// (payments, telemed, insurance, locales, WhatsApp). Every gated surface calls
// flagEnabled() before doing anything user-visible.
//
// Two layers of control:
//   1. HOSPITRA_DISABLE_ALL_FLAGGED=true → global hard kill-switch (env). Wins
//      over everything: a single redeploy-free panic button that forces every
//      flagged surface OFF regardless of stored state.
//   2. The `featureFlags` store (admin-flippable, audited) → per-flag state.
//
// FLAG_DEFINITIONS is the single source of truth. `public` flags are exposed to
// the SPA via GET /flags so the UI can hide inactive surfaces; non-public flags
// (DPDP_CONSENT_ENFORCED, WHATSAPP_EN) stay server-side only.

export const FLAG_DEFINITIONS = [
  { key: 'PAYMENT_ENABLED',          default: false, public: true,  description: 'Live Razorpay payments. Dark until merchant KYC + Route sub-merchant clear.' },
  { key: 'TELEMED_ENABLED',          default: false, public: true,  description: 'Telemedicine consults. Dark until eMudhra DSC + NMC verification + on-call rota.' },
  { key: 'INSURANCE_DISPLAY_ENABLED', default: false, public: true,  description: 'Insurance policy wallet + cashless badge. Dark until counsel ratifies IRDAI copy.' },
  { key: 'DOCTOR_BOOKING_ENABLED',   default: false, public: true,  description: 'Per-doctor "Book Consult" CTA. Depends on telemed legal stack.' },
  { key: 'LOCALE_HI_BETA',           default: false, public: true,  description: 'Hindi locale (opt-in beta) until medical-reviewer translation pass.' },
  { key: 'LOCALE_KN_BETA',           default: false, public: true,  description: 'Kannada locale (opt-in beta) until medical-reviewer translation pass.' },
  { key: 'WHATSAPP_EN',              default: false, public: false, description: 'WhatsApp EN notifications. Dark until Meta template approval; SMS fallback meanwhile.' },
  { key: 'DPDP_CONSENT_ENFORCED',    default: false, public: false, description: 'Enforce DPDP consent on PHI writes. On once counsel ratifies banner copy + retention schedule.' },
];

export const FLAG_KEYS = FLAG_DEFINITIONS.map((f) => f.key);

const FLAG_BY_KEY = new Map(FLAG_DEFINITIONS.map((f) => [f.key, f]));

// Env hard kill-switch. Re-read on every call so it can be toggled by a
// process restart without rebuilding the flag map.
function globalKill() {
  return String(process.env.HOSPITRA_DISABLE_ALL_FLAGGED || '').toLowerCase() === 'true';
}

// Effective state of one flag. `flagsStore` is the in-memory featureFlags array
// (passed in, not imported, to avoid a circular dependency with state/index.js).
// Falls back to the definition default when no stored row exists — so a flag
// added to FLAG_DEFINITIONS after the collection was first seeded still resolves
// correctly without a migration.
export function flagEnabled(key, flagsStore) {
  if (globalKill()) return false;
  const rec = (flagsStore || []).find((f) => f.key === key);
  if (rec) return !!rec.enabled;
  const def = FLAG_BY_KEY.get(key);
  return def ? !!def.default : false;
}

// Public-safe snapshot for the SPA. Never leaks non-public flags.
export function publicFlags(flagsStore) {
  const kill = globalKill();
  const out = {};
  for (const def of FLAG_DEFINITIONS) {
    if (!def.public) continue;
    const rec = (flagsStore || []).find((f) => f.key === def.key);
    out[def.key] = kill ? false : (rec ? !!rec.enabled : !!def.default);
  }
  return out;
}

// Seed rows for the featureFlags store, derived from the definitions. Ships in
// every environment (this is infrastructure, not demo content).
export function seedFlags() {
  return FLAG_DEFINITIONS.map((d) => ({
    key: d.key,
    enabled: d.default,
    description: d.description,
    public: d.public,
    updatedAt: null,
    updatedBy: null,
  }));
}
