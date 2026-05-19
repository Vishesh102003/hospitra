// Validation schemas for /provider/* endpoints.
import _ev from 'express-validator';
const { body } = _ev;
import { SLOT_REGEX } from '../../helpers/constants.js';

export const profileSchema = [
  body('name').optional().isString().trim().isLength({ min: 2, max: 200 }),
  body('overview').optional().isString().isLength({ max: 2000 }),
  body('location').optional().isString().isLength({ max: 200 }),
  body('address').optional().isString().isLength({ max: 300 }),
  body('phone').optional().isString().isLength({ max: 20 }),
  body('timings').optional().isString().isLength({ max: 200 }),
];

export const createServiceSchema = [
  body('name').isString().trim().isLength({ min: 2, max: 200 }),
  body('category').isString().trim().isLength({ min: 2, max: 100 }),
  body('serviceType').isString().trim().isLength({ min: 2, max: 100 }),
  body('price').isFloat({ min: 0, max: 1000000 }),
  body('duration').optional().isString().isLength({ max: 50 }),
  body('preparation').optional().isString().isLength({ max: 500 }),
];

export const updateServiceSchema = [
  body('name').optional().isString().trim().isLength({ min: 2, max: 200 }),
  body('category').optional().isString().isLength({ max: 100 }),
  body('serviceType').optional().isString().isLength({ max: 100 }),
  body('specialty').optional().isString().isLength({ max: 100 }),
  body('price').optional().isFloat({ min: 0, max: 1000000 }),
  body('duration').optional().isString().isLength({ max: 50 }),
  body('preparation').optional().isString().isLength({ max: 500 }),
  body('active').optional().isBoolean(),
];

export const availabilitySchema = [
  body('slots').isArray({ min: 1, max: 48 }),
  body('slots.*').isString().matches(SLOT_REGEX).withMessage('Slot must be like "09:00 AM" or "Now".'),
  body('blackoutDates').optional().isArray({ max: 60 }),
  body('blackoutDates.*').optional().isString().isLength({ min: 10, max: 10 }),
];

export const serviceAvailabilitySchema = [
  body('slots').isArray({ min: 1, max: 48 }),
  body('slots.*').isString().matches(SLOT_REGEX),
];

export const bedsSchema = [
  body('icu').optional().isInt({ min: 0, max: 10000 }),
  body('general').optional().isInt({ min: 0, max: 10000 }),
  body('emergency').optional().isInt({ min: 0, max: 10000 }),
];
