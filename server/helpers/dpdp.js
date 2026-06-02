// DPDP Act 2023 — consent vocabulary + retention schedule (single source of
// truth for the banner, the privacy page, and consent records).
//
// ⚠️ INTERIM copy — pending healthtech counsel ratification. The labels,
// descriptions, retention periods and POLICY_VERSION below are engineering
// drafts; counsel finalises them before DPDP_CONSENT_ENFORCED is flipped on.

export const POLICY_VERSION = '2026-05-draft-1';

// Granular consent purposes (DPDP §6). `required` purposes are necessary to
// deliver the service and can't be declined; the rest are opt-in, default OFF.
export const CONSENT_PURPOSES = [
  { key: 'essential',         label: 'Essential',             required: true,  default: true,  description: 'Account, security, booking fulfilment and fraud prevention. Required to use Hospitra.' },
  { key: 'location',          label: 'Location',              required: false, default: false, description: 'Use your approximate city (from your IP) to show nearby providers. Not stored against your profile.' },
  { key: 'analytics',         label: 'Analytics',             required: false, default: false, description: 'Anonymous usage analytics so we can improve the product.' },
  { key: 'marketing',         label: 'Updates & offers',      required: false, default: false, description: 'Health tips, offers and product updates over email / WhatsApp / SMS.' },
  { key: 'telemed_recording', label: 'Teleconsult recording', required: false, default: false, description: 'Record teleconsultations for medical record-keeping (NMC 2020). Applies only if you book a teleconsult.' },
  { key: 'insurance_sharing', label: 'Insurance sharing',     required: false, default: false, description: 'Share the minimum policy data needed to process a cashless claim with your insurer / TPA. Applies only if you use insurance.' },
];

// Retention schedule (DPDP §8 storage limitation). INTERIM — counsel to confirm.
export const RETENTION_SCHEDULE = [
  { dataClass: 'Account & profile',               period: 'Life of account + 30 days after deletion', basis: 'Service provision' },
  { dataClass: 'Bookings & invoices',             period: '8 years',                                   basis: 'Income Tax Act 1961 / financial records' },
  { dataClass: 'Medical reports & prescriptions', period: '3 years',                                   basis: 'NMC Telemedicine Guidelines 2020' },
  { dataClass: 'Teleconsult recordings',          period: '3 years',                                   basis: 'NMC 2020' },
  { dataClass: 'Insurance / claim records',       period: '8 years',                                   basis: 'IRDAI / tax' },
  { dataClass: 'Consent records',                 period: 'Life of account + 8 years',                 basis: 'Proof of consent (DPDP §6)' },
  { dataClass: 'Support chat & notifications',    period: '2 years',                                   basis: 'Service / dispute resolution' },
];

export function defaultConsent() {
  return CONSENT_PURPOSES.reduce((acc, p) => { acc[p.key] = Boolean(p.default); return acc; }, {});
}

// Coerce an incoming purposes map to known keys; required purposes forced ON.
export function normalizeConsent(input = {}) {
  return CONSENT_PURPOSES.reduce((acc, p) => {
    acc[p.key] = p.required ? true : Boolean(input[p.key]);
    return acc;
  }, {});
}

// Does a stored consent record grant a purpose? Used by the (currently OFF)
// enforcement path — see DPDP_CONSENT_ENFORCED.
export function consentGrants(record, purposeKey) {
  return Boolean(record && record.purposes && record.purposes[purposeKey]);
}
