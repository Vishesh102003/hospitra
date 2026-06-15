// Invoice + provider rating helpers.
// buildInvoice splits the booking amount into taxable value + CGST/SGST per
// India's GST rules. recomputeProviderRating averages all visible reviews.
import { providers, reviews } from '../state/index.js';
import { GST_RATE } from './constants.js';
import { id, now } from './ids.js';

export function buildInvoice(booking) {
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

export function recomputeProviderRating(providerId) {
  const provider = providers.find((item) => item.id === providerId);
  if (!provider) return;
  const list = reviews.filter((item) => item.providerId === providerId && !item.hidden);
  provider.reviewCount = list.length;
  if (!list.length) {
    provider.rating = 0;
    return;
  }
  const avg = list.reduce((sum, item) => sum + item.rating, 0) / list.length;
  provider.rating = Math.round(avg * 10) / 10;
}
