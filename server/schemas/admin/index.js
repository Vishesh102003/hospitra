// Validation schemas for /admin/* moderation endpoints.
import _ev from 'express-validator';
const { body } = _ev;

export const providerStatusSchema = [
  body('status').isIn(['verified', 'pending', 'rejected', 'suspended', 'docs_submitted']),
];

export const kycRejectSchema = [
  body('reason').isString().trim().isLength({ min: 3, max: 500 }),
];
