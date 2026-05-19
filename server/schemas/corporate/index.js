// Validation schemas for /corporate/* + /admin/b2b/* endpoints.
import _ev from 'express-validator';
const { body } = _ev;
import { B2B_SERVICE_TYPES } from '../../helpers/constants.js';

export const corporateRequestSchema = [
  body('companyName').optional().isString().isLength({ max: 200 }),
  body('contactName').optional().isString().isLength({ max: 200 }),
  body('email').optional().isEmail().normalizeEmail(),
  body('phone').optional().isString().isLength({ max: 20 }),
  body('employees').optional().isInt({ min: 1, max: 1000000 }),
  body('message').optional().isString().isLength({ max: 2000 }),
];

export const corporateEmployeeSchema = [
  body('name').isString().trim().isLength({ min: 2, max: 200 }),
  body('email').isEmail().normalizeEmail(),
  body('phone').optional().isString().isLength({ max: 20 }),
  body('members').optional().isInt({ min: 0, max: 20 }),
];

export const corporateCampSchema = [
  body('type').optional().isIn(['health_check', 'vaccination', 'wellness_screening', 'mental_health']),
  body('location').isString().trim().isLength({ min: 2, max: 200 }),
  body('expectedAttendees').isInt({ min: 1, max: 100000 }),
  body('preferredDates').optional().isArray({ max: 10 }),
  body('services').optional().isArray({ max: 30 }),
  body('notes').optional().isString().isLength({ max: 2000 }),
];

// ── B2B sales pipeline (PRD §3) ───────────────────────────────────────
export const b2bRequestSchema = [
  body('companyName').isString().trim().isLength({ min: 2, max: 200 }),
  body('contactName').isString().trim().isLength({ min: 2, max: 100 }),
  body('email').isEmail().normalizeEmail(),
  body('phone').isString().trim().isLength({ min: 8, max: 20 }),
  body('employees').isInt({ min: 1, max: 1000000 }),
  body('locations').optional().isArray({ max: 50 }),
  body('serviceTypes').isArray({ min: 1 }),
  body('serviceTypes.*').isIn(B2B_SERVICE_TYPES),
  body('notes').optional().isString().isLength({ max: 2000 }),
];

export const b2bAnalysisSchema = [
  body('notes').isString().trim().isLength({ min: 5, max: 5000 }),
  body('recommendedPlan').optional().isString().isLength({ max: 500 }),
  body('priority').optional().isIn(['low', 'normal', 'high', 'urgent']),
];

export const b2bQuotationSchema = [
  body('lineItems').isArray({ min: 1, max: 50 }),
  body('lineItems.*.service').isString().isLength({ min: 1, max: 200 }),
  body('lineItems.*.qty').isInt({ min: 1, max: 1000000 }),
  body('lineItems.*.unitPrice').isFloat({ min: 0, max: 10_000_000 }),
  body('validityDays').optional().isInt({ min: 1, max: 365 }),
  body('terms').optional().isString().isLength({ max: 5000 }),
];

export const b2bAcceptSchema = [ body('confirm').equals('I ACCEPT THIS QUOTATION') ];
export const b2bRejectSchema = [ body('reason').optional().isString().isLength({ max: 500 }) ];

export const b2bAgreementSchema = [
  body('terms').isString().trim().isLength({ min: 50, max: 30000 }),
  body('startDate').optional().isString().isLength({ min: 10, max: 10 }),
  body('endDate').optional().isString().isLength({ min: 10, max: 10 }),
];

export const b2bSignSchema = [
  body('confirm').equals('I AGREE TO THESE TERMS'),
  body('signedName').isString().trim().isLength({ min: 2, max: 100 }),
];

export const b2bScheduleSchema = [
  body('type').isIn(B2B_SERVICE_TYPES),
  body('date').isString().isLength({ min: 10, max: 10 }),
  body('location').isString().isLength({ min: 2, max: 200 }),
  body('providerId').optional().isString().isLength({ max: 100 }),
  body('mode').optional().isIn(['on_site', 'off_site', 'hybrid']),
  body('notes').optional().isString().isLength({ max: 2000 }),
];

export const b2bScheduleUpdateSchema = [
  body('status').optional().isIn(['scheduled', 'in_progress', 'completed', 'cancelled']),
  body('notes').optional().isString().isLength({ max: 2000 }),
];
