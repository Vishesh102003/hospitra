// Validation schemas for /admin/* moderation endpoints.
import { body } from 'express-validator';

export const providerStatusSchema = [
  body('status').isIn(['verified', 'pending', 'rejected', 'suspended', 'docs_submitted']),
];

export const kycRejectSchema = [
  body('reason').isString().trim().isLength({ min: 3, max: 500 }),
];
