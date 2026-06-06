// Validation schemas for /auth/* endpoints.
// Imported by routes/auth.js + the legacy marketplace.js until full split.
import _ev from 'express-validator';
const { body } = _ev;

// Roles a caller may self-assign through PUBLIC signup (register / OTP).
// `admin` AND `corporate` are deliberately excluded:
//   • `admin` — an unauthenticated user must never mint a privileged account.
//   • `corporate` — companies are provisioned by the Super Admin and their
//     employees by HR (locked role model Q7/Q15). The old self-signup path
//     silently minted a brand-new company with a live discount code on nothing
//     more than an email or a phone OTP — a real privilege/discount escalation.
//     Employees still onboard as `patient`s and link to their company via a
//     roster-checked `corporateCode` (see /auth/register), which is unaffected.
// `provider` stays: a self-serve storefront is created `pending`/unverified and
// only goes live after KYC approval (routes/kyc.js), so it is not an escalation.
// Admin/staff and corporate accounts are provisioned out-of-band (seed / DB),
// never via these routes. `loginSchema` keeps every role because login only
// authenticates an account that already exists; it cannot create one.
export const PUBLIC_SIGNUP_ROLES = ['patient', 'provider'];

export const sendOtpSchema = [
  body('phone').isString().trim().isLength({ min: 8, max: 20 }).withMessage('Valid phone required.'),
  body('role').optional().isIn(PUBLIC_SIGNUP_ROLES).withMessage('Invalid role.'),
];

export const verifyOtpSchema = [
  body('phone').isString().trim().isLength({ min: 8, max: 20 }),
  body('otp').isString().trim().isLength({ min: 4, max: 8 }).matches(/^\d+$/).withMessage('OTP must be digits.'),
  body('role').optional().isIn(PUBLIC_SIGNUP_ROLES),
];

export const loginSchema = [
  body('email').isEmail().withMessage('Valid email required.').normalizeEmail(),
  body('password').isString().isLength({ min: 1, max: 256 }).withMessage('Password required.'),
  body('role').optional().isIn(['patient', 'provider', 'corporate', 'admin', 'doctor']),
];

export const registerSchema = [
  body('email').isEmail().normalizeEmail(),
  body('password').isString().isLength({ min: 8, max: 256 }).withMessage('Password must be at least 8 characters.'),
  body('name').isString().trim().isLength({ min: 2, max: 100 }),
  body('phone').optional().isString().isLength({ min: 8, max: 20 }),
  body('role').optional().isIn(PUBLIC_SIGNUP_ROLES),
  body('corporateCode').optional().isString().trim().isLength({ max: 32 }),
];
