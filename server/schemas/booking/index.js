// Validation schemas for /bookings/* endpoints.
import _ev from 'express-validator';
const { body } = _ev;

export const createBookingSchema = [
  body('providerId').isString().trim().notEmpty().withMessage('providerId required.'),
  body('serviceId').isString().trim().notEmpty().withMessage('serviceId required.'),
  body('date').isString().trim().notEmpty().withMessage('date required.'),
  body('slot').isString().trim().notEmpty().withMessage('slot required.'),
  body('paymentMethod').optional().isIn(['UPI', 'Card', 'NetBanking', 'Wallet', 'Cash']),
  body('patient.name').optional().isString().isLength({ max: 100 }),
  body('patient.phone').optional().isString().isLength({ max: 20 }),
  body('patient.email').optional().isEmail(),
  body('coupon').optional().isString().isLength({ max: 32 }),
];

export const followUpSchema = [
  body('date').optional().isString().isLength({ min: 8, max: 12 }),
  body('slot').optional().isString().isLength({ max: 30 }),
  body('paymentMethod').optional().isIn(['UPI', 'Card', 'NetBanking', 'Wallet', 'Cash']),
  body('notes').optional().isString().isLength({ max: 500 }),
];

export const rateBookingSchema = [
  body('rating').isFloat({ min: 1, max: 5 }),
  body('comment').optional().isString().isLength({ max: 600 }),
];

export const providerBookingStatusSchema = [
  body('status').isIn(['pending', 'confirmed', 'checked_in', 'in_progress', 'completed', 'cancelled', 'rejected']),
  body('rejectionReason').optional().isString().isLength({ max: 500 }),
];
