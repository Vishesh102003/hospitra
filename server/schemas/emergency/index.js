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
];
