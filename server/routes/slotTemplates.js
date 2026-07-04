// ENH-4 — Centralised Slot Management by Super Admin.
//
// Hospitra (Super Admin) defines master slot templates: a start/end window plus
// a slot duration (15/30/45/60 min). The booking engine AUTO-GENERATES the
// individual slot times from each template, so slots are no longer hardcoded.
// Templates carry an assignment scope (doctors / diagnostics / packages /
// services) — the "master slot configuration". Provider-level blocking already
// exists (routes in marketplace.js / AvailabilityPanel), and the user booking
// flow already hides blocked, booked and expired slots — so this module focuses
// on the centralised creation + assignment layer the ticket adds.
import _express from 'express';
const { Router } = _express;
import { validate } from '../middleware/validate.js';
import { auth, role, ok } from '../middleware/authz.js';
import { persistItem } from '../db/store.js';
import { slotTemplates } from '../state/index.js';
import { id, now } from '../helpers/ids.js';
import { recordAudit } from '../helpers/audit.js';
import { generateSlots } from '../helpers/slots.js';
import {
  createSlotTemplateSchema,
  updateSlotTemplateSchema,
  SLOT_SCOPES,
} from '../schemas/slotTemplates/index.js';

const router = Router();

// Attach the auto-generated slot list so callers never re-derive it. Templates
// with an inverted/empty window resolve to slots: [] rather than erroring.
function withSlots(t) {
  return { ...t, slots: generateSlots(t.startTime, t.endTime, t.durationMinutes) };
}

const cleanScopes = (arr) =>
  Array.isArray(arr) ? [...new Set(arr.filter((s) => SLOT_SCOPES.includes(s)))] : [];

// ── Public / consumer read — active templates only ────────────────────────
// Providers (managing availability) and the booking flow read the master
// templates here. Only active ones are exposed.
router.get('/slot-templates', auth, (req, res) => {
  const active = slotTemplates.filter((t) => t.active !== false).map(withSlots);
  ok(res, active);
});

// ── Super Admin CRUD ──────────────────────────────────────────────────────
router.get('/admin/slot-templates', auth, role('admin'), (req, res) => {
  ok(res, slotTemplates.map(withSlots));
});

router.post('/admin/slot-templates', auth, role('admin'), createSlotTemplateSchema, validate, (req, res) => {
  // End must be after start — validators check format, not ordering.
  if (req.body.endTime <= req.body.startTime) {
    return res.status(400).json({ success: false, message: 'End time must be after start time.' });
  }
  const template = {
    id: id('slottpl'),
    label: (req.body.label || '').trim() || `${req.body.startTime}–${req.body.endTime} · ${req.body.durationMinutes} min`,
    startTime: req.body.startTime,
    endTime: req.body.endTime,
    durationMinutes: Number(req.body.durationMinutes),
    appliesTo: cleanScopes(req.body.appliesTo).length ? cleanScopes(req.body.appliesTo) : [...SLOT_SCOPES],
    active: req.body.active === undefined ? true : Boolean(req.body.active),
    createdAt: now(),
    updatedAt: now(),
  };
  slotTemplates.unshift(template);
  recordAudit({ actorId: req.user.id, action: 'slot_template.create', entity: 'slotTemplate', entityId: template.id });
  ok(res, withSlots(template), 'Slot template created.', 201);
});

router.patch('/admin/slot-templates/:id', auth, role('admin'), updateSlotTemplateSchema, validate, (req, res) => {
  const t = slotTemplates.find((x) => x.id === req.params.id);
  if (!t) return res.status(404).json({ success: false, message: 'Slot template not found.' });
  const startTime = req.body.startTime ?? t.startTime;
  const endTime = req.body.endTime ?? t.endTime;
  if (endTime <= startTime) {
    return res.status(400).json({ success: false, message: 'End time must be after start time.' });
  }
  if (req.body.label !== undefined) t.label = req.body.label.trim() || t.label;
  if (req.body.startTime !== undefined) t.startTime = req.body.startTime;
  if (req.body.endTime !== undefined) t.endTime = req.body.endTime;
  if (req.body.durationMinutes !== undefined) t.durationMinutes = Number(req.body.durationMinutes);
  if (req.body.appliesTo !== undefined) {
    const scopes = cleanScopes(req.body.appliesTo);
    if (scopes.length === 0) {
      return res.status(400).json({ success: false, message: 'Assign the template to at least one scope.' });
    }
    t.appliesTo = scopes;
  }
  if (req.body.active !== undefined) t.active = Boolean(req.body.active);
  t.updatedAt = now();
  persistItem('slotTemplates', t);
  recordAudit({ actorId: req.user.id, action: 'slot_template.update', entity: 'slotTemplate', entityId: t.id });
  ok(res, withSlots(t), 'Slot template updated.');
});

router.delete('/admin/slot-templates/:id', auth, role('admin'), (req, res) => {
  const idx = slotTemplates.findIndex((x) => x.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Slot template not found.' });
  slotTemplates.splice(idx, 1);
  recordAudit({ actorId: req.user.id, action: 'slot_template.remove', entity: 'slotTemplate', entityId: req.params.id });
  ok(res, { id: req.params.id }, 'Slot template removed.');
});

export default router;
