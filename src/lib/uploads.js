// Shared report/document upload policy — single source of truth for the
// categories, the file-picker accept filter, and client-side validation used
// by both the provider (reports) and patient (documents) upload flows.
export const REPORT_TYPES = ['Lab Reports', 'Diagnostic Reports', 'Consultation Notes', 'Prescription', 'Others'];

export const REPORT_FILE_ACCEPT = '.pdf,.jpg,.jpeg,.png,image/jpeg,image/png,application/pdf';

const ALLOWED_MIMES = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
const MAX_BYTES = 10 * 1024 * 1024;

// Returns a user-facing error message, or null when the file passes.
export function reportFileError(file) {
  if (!ALLOWED_MIMES.includes(file.type)) return 'Only PDF, JPG, PNG files allowed.';
  if (file.size > MAX_BYTES) return 'File must be under 10 MB.';
  return null;
}
