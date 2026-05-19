// Validation schemas for KYC document review.
import _ev from 'express-validator';
const { body } = _ev;
import { KYC_DOC_TYPES } from '../../helpers/constants.js';

export const kycUploadSchema = [ body('type').isIn(KYC_DOC_TYPES) ];

export const kycRejectSchema = [ body('reason').isString().trim().isLength({ min: 3, max: 500 }) ];
