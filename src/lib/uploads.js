// Shared report/document upload policy — single source of truth for the
// categories, the file-picker accept filter, and client-side validation used
// by both the provider (reports) and patient (documents) upload flows.
export const REPORT_TYPES = ['Lab Reports', 'Diagnostic Reports', 'Consultation', 'Prescription', 'Fitness Certificate', 'Others'];

// Reports persisted before the category rename carry legacy labels — map them
// onto the current categories so filters/counts keep matching stored data.
const LEGACY_REPORT_TYPES = {
  'consultation notes': 'Consultation',
  'consultation report': 'Consultation',
};
export function normalizeReportType(type) {
  const key = String(type || '').trim().toLowerCase();
  return LEGACY_REPORT_TYPES[key] || REPORT_TYPES.find((t) => t.toLowerCase() === key) || (type || '');
}

export const REPORT_FILE_ACCEPT = '.pdf,.jpg,.jpeg,.png,image/jpeg,image/png,application/pdf';

const ALLOWED_MIMES = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
const MAX_BYTES = 10 * 1024 * 1024;

// Returns a user-facing error message, or null when the file passes.
export function reportFileError(file) {
  if (!ALLOWED_MIMES.includes(file.type)) return 'Only PDF, JPG, PNG files allowed.';
  if (file.size > MAX_BYTES) return 'File must be under 10 MB.';
  return null;
}
