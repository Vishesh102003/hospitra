// Validation schemas for Super Admin slot templates (ENH-4).
import _ev from 'express-validator';
const { body } = _ev;

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

// Slot durations the ticket calls for: 15 / 30 / 45 / 60 minutes.
export const SLOT_DURATIONS = [15, 30, 45, 60];

// Who a template can be assigned to (master slot configuration scope).
// PROVIDER-LEVEL scopes only (QA process decision, 2026-07-09): templates
// apply to what providers sell — diagnostics, packages, services — NEVER to
// doctors. Doctor slots are always generated from the doctor's own
// consultation length + availability windows.
export const SLOT_SCOPES = ['diagnostics', 'packages', 'services'];

export const createSlotTemplateSchema = [
  body('label').optional().isString().trim().isLength({ max: 120 }),
  body('startTime').isString().matches(HHMM).withMessage('Start time must be "HH:MM" (24h).'),
  body('endTime').isString().matches(HHMM).withMessage('End time must be "HH:MM" (24h).'),
  body('durationMinutes').isInt().toInt().isIn(SLOT_DURATIONS).withMessage('Duration must be 15, 30, 45 or 60 minutes.'),
  body('appliesTo').optional().isArray({ max: 4 }),
  body('appliesTo.*').optional().isString().isIn(SLOT_SCOPES),
  body('active').optional().isBoolean(),
];

export const updateSlotTemplateSchema = [
  body('label').optional().isString().trim().isLength({ max: 120 }),
  body('startTime').optional().isString().matches(HHMM).withMessage('Start time must be "HH:MM" (24h).'),
  body('endTime').optional().isString().matches(HHMM).withMessage('End time must be "HH:MM" (24h).'),
  body('durationMinutes').optional().isInt().toInt().isIn(SLOT_DURATIONS).withMessage('Duration must be 15, 30, 45 or 60 minutes.'),
  body('appliesTo').optional().isArray({ max: 4 }),
  body('appliesTo.*').optional().isString().isIn(SLOT_SCOPES),
  body('active').optional().isBoolean(),
];
