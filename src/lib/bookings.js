// Shared booking-display helpers (BUG-6). Single source of truth for the label
// shown as the "Service" of a booking. Prefers the server-computed
// `serviceLabel`, then falls back to local logic so older cached bookings and
// pre-creation summaries render consistently:
//   - Doctor booking  → "Consultation"
//   - Package booking → package name
//   - Service booking → the service name
export function bookingServiceLabel(booking) {
  if (!booking) return 'Service';
  if (booking.serviceLabel) return booking.serviceLabel;
  if (booking.doctor || booking.doctorId) return 'Consultation';
  return booking.service?.name || booking.packageName || 'Service';
}
