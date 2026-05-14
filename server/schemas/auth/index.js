// Validation schemas for /auth/* endpoints.
// Imported by routes/auth.js + the legacy marketplace.js until full split.
import { body } from 'express-validator';

export const sendOtpSchema = [
  body('phone').isString().trim().isLength({ min: 8, max: 20 }).withMessage('Valid phone required.'),
  body('role').optional().isIn(['patient', 'provider', 'corporate', 'admin']).withMessage('Invalid role.'),
];

export const verifyOtpSchema = [
  body('phone').isString().trim().isLength({ min: 8, max: 20 }),
  body('otp').isString().trim().isLength({ min: 4, max: 8 }).matches(/^\d+$/).withMessage('OTP must be digits.'),
  body('role').optional().isIn(['patient', 'provider', 'corporate', 'admin']),
];

export const loginSchema = [
  body('email').isEmail().withMessage('Valid email required.').normalizeEmail(),
  body('password').isString().isLength({ min: 1, max: 256 }).withMessage('Password required.'),
  body('role').optional().isIn(['patient', 'provider', 'corporate', 'admin']),
];

export const registerSchema = [
  body('email').isEmail().normalizeEmail(),
  body('password').isString().isLength({ min: 8, max: 256 }).withMessage('Password must be at least 8 characters.'),
  body('name').isString().trim().isLength({ min: 2, max: 100 }),
  body('phone').optional().isString().isLength({ min: 8, max: 20 }),
  body('role').optional().isIn(['patient', 'provider', 'corporate', 'admin']),
  body('corporateCode').optional().isString().trim().isLength({ max: 32 }),
];
