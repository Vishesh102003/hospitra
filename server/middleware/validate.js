import _ev from 'express-validator';
const { validationResult } = _ev;

// Field-name → user-friendly label. Falls back to the field name if absent.
const FIELD_LABEL = {
  email: 'Email',
  password: 'Password',
  phone: 'Phone',
  name: 'Name',
  otp: 'OTP code',
  role: 'Role',
  providerId: 'Provider',
  serviceId: 'Service',
  bookingId: 'Booking',
  planId: 'Plan',
  date: 'Date',
  slot: 'Time slot',
  rating: 'Rating',
  status: 'Status',
  summary: 'Summary',
  category: 'Category',
  severity: 'Severity',
  location: 'Location',
  expectedAttendees: 'Expected attendees',
  paymentMethod: 'Payment method',
  lat: 'Latitude',
  lng: 'Longitude',
};

function friendlyMessage(err) {
  // If the validator authors set .withMessage, respect it as-is.
  if (err.msg && err.msg !== 'Invalid value') return err.msg;
  const label = FIELD_LABEL[err.path] || err.path || 'A field';
  return `${label} is missing or invalid.`;
}

// Short-circuits with 400 on any express-validator failure.
// Pairs validator chains: router.post('/x', [body(...), ...], validate, handler).
export function validate(req, res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();
  const list = errors.array();
  return res.status(400).json({
    success: false,
    message: friendlyMessage(list[0]),
    errors: list.map((e) => ({ field: e.path, message: friendlyMessage(e) })),
    requestId: req.requestId,
  });
}
