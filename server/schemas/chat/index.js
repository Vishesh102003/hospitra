// Validation schemas for chat thread + message endpoints.
import _ev from 'express-validator';
const { body } = _ev;

export const openThreadSchema = [
  body('subject').optional().isString().isLength({ max: 200 }),
];

export const sendMessageSchema = [
  body('body').isString().trim().isLength({ min: 1, max: 4000 }),
];
