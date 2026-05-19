// Validation schemas for /user/* endpoints (profile + family + dpdp).
import _ev from 'express-validator';
const { body } = _ev;
import { VALID_RELATIONS, BLOOD_GROUPS } from '../../helpers/constants.js';

export const profileSchema = [
  body('name').optional().isString().trim().isLength({ min: 2, max: 100 }),
  body('phone').optional().isString().trim().isLength({ min: 8, max: 20 }),
  body('email').optional().isEmail(),
];

export const familyCreateSchema = [
  body('name').isString().trim().isLength({ min: 2, max: 100 }),
  body('relation').isIn(VALID_RELATIONS),
  body('age').optional().isInt({ min: 0, max: 130 }),
  body('phone').optional().isString().isLength({ min: 6, max: 20 }),
  body('bloodGroup').optional().isIn(BLOOD_GROUPS),
  body('allergies').optional().isString().isLength({ max: 500 }),
  body('conditions').optional().isString().isLength({ max: 500 }),
];

export const familyUpdateSchema = [
  body('name').optional().isString().trim().isLength({ min: 2, max: 100 }),
  body('relation').optional().isIn(VALID_RELATIONS),
  body('age').optional().isInt({ min: 0, max: 130 }),
  body('phone').optional().isString().isLength({ min: 6, max: 20 }),
  body('bloodGroup').optional().isIn(BLOOD_GROUPS),
  body('allergies').optional().isString().isLength({ max: 500 }),
  body('conditions').optional().isString().isLength({ max: 500 }),
];

export const dpdpDeleteSchema = [
  body('confirm').equals('DELETE MY ACCOUNT'),
];
