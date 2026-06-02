// Insurance DISPLAY shell helpers (Implementation A — display only).
//
// ⚠️ IRDAI BOUNDARY: this surface must NOT solicit, compare or transact
// insurance. It only (a) lets a user record their own policy in a wallet and
// (b) shows which insurers a hospital is "in-network" for. All cashless-badge
// and wallet copy must be verbatim-approved by counsel before
// INSURANCE_DISPLAY_ENABLED is flipped on, to stay outside the Web Aggregator
// definition. No Vitraya, no claim submission, no premium handling.

// Curated cashless network Hospitra surfaces as "in-network" (INTERIM list).
export const CASHLESS_NETWORK = ['Star Health', 'HDFC ERGO', 'ICICI Lombard', 'Niva Bupa', 'Care Health', 'Bajaj Allianz'];

// Policy numbers are PHI (DPDP §11). We store the value but only ever return a
// masked form. ACTIVATION TODO: field-encrypt policyNumber + documentRef at
// rest (the in-memory proxy + Mongo mirror are not encrypted today).
export function maskPolicyNumber(n) {
  const s = String(n || '').trim();
  if (!s) return '';
  return s.length <= 4 ? `••••${s}` : `••••${s.slice(-4)}`;
}
