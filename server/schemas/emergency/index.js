// Validation schemas for /emergency/* endpoints.
import _ev from 'express-validator';
const { body } = _ev;

export const emergencyRequestSchema = [
  body('lat').optional().isFloat({ min: -90, max: 90 }),
  body('lng').optional().isFloat({ min: -180, max: 180 }),
  body('symptoms').optional().isString().isLength({ max: 1000 }),
  body('contactPhone').optional().isString().isLength({ max: 20 }),
  body('emergencyContact').optional().isString().isLength({ max: 200 }),
  body('location').optional().isString().isLength({ max: 200 }),
  body('need').optional().isString().isLength({ max: 60 }), // e.g. 'ambulance'
  // The SOS endpoint is unauthenticated — validate the nested patient object
  // rather than storing it verbatim (it is later surfaced to the matched
  // provider/admin and echoed back via GET /emergency/:caseNumber).
  // values:'null' — the SOS page sends `patient: null` for logged-out users;
  // default optional() only skips undefined and would 400 the anonymous flow.
  body('patient').optional({ values: 'null' }).isObject(),
  body('patient.name').optional().isString().trim().isLength({ max: 120 }),
  body('patient.age').optional().isInt({ min: 0, max: 150 }),
  body('patient.gender').optional().isString().isLength({ max: 20 }),
  body('patient.phone').optional().isString().isLength({ max: 20 }),
];
