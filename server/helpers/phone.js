// Normalises Indian phone inputs to E.164. Accepts:
//   "9876543210"      → "+919876543210"
//   "+91 9876543210"  → "+919876543210"
//   "919876543210"    → "+919876543210"
// Returns null when no digits.
export function normalizePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length > 10) return `+${digits}`;
  return `+91${digits}`;
}
