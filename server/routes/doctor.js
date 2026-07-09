// Doctor self-service routes. A doctor is a `doctor`-role user linked to a
// provider (`user.providerId`) and to a nested `provider.doctors[]` entry
// (`user.doctorId`). They see only their own bookings + a revenue-share figure;
// the provider (not the doctor) sets `revenueSharePercent`.
import _express from 'express';
const { Router } = _express;
import _ev from 'express-validator';
const { body } = _ev;
import { auth, role, ok } from '../middleware/authz.js';
import { validate } from '../middleware/validate.js';
import { persistItem } from '../db/store.js';
import { providers, bookings } from '../state/index.js';
import { enrichBooking, withDailySlots } from '../helpers/enrichers.js';
import { recordAudit } from '../helpers/audit.js';

const router = Router();

// Resolve the acting doctor's provider + their nested doctor entry.
function locate(req) {
  const provider = providers.find((p) => p.id === req.user.providerId);
  const doctor = provider ? (provider.doctors || []).find((d) => d.id === req.user.doctorId) : null;
  return { provider, doctor };
}

const GONE = { success: false, message: 'Your doctor profile is no longer available — please contact your provider.' };

router.get('/doctor/dashboard', auth, role('doctor'), (req, res) => {
  const { provider, doctor } = locate(req);
  if (!provider || !doctor) return res.status(404).json(GONE);
  const myBookings = bookings.filter((b) => b.doctorId === doctor.id).map(enrichBooking);
  const share = Number(doctor.revenueSharePercent) || 0;
  // Earned share over collected (confirmed/completed) bookings — informational
  // provider->doctor split; not a platform settlement figure.
  const total = myBookings
    .filter((b) => ['confirmed', 'completed'].includes(b.status))
    .reduce((sum, b) => sum + Math.round(((b.amount || 0) * share) / 100), 0);
  ok(res, {
    profile: withDailySlots(doctor),
    provider: { id: provider.id, name: provider.name, type: provider.type, location: provider.location },
    bookings: myBookings,
    earnings: { revenueSharePercent: share, total, bookings: myBookings.length, currency: 'INR' },
  });
});

// Doctor edits their OWN profile subset. revenueSharePercent is intentionally
// excluded — only the provider controls the payout split.
const DOCTOR_SELF_FIELDS = ['specialty', 'experience', 'fee', 'nmcRegistration', 'bio', 'photo'];
router.patch('/doctor/profile', auth, role('doctor'),
  [
    body('specialty').optional().isString().isLength({ max: 120 }),
    body('experience').optional().isString().isLength({ max: 60 }),
    body('fee').optional().isFloat({ min: 0, max: 1000000 }),
    body('nmcRegistration').optional().isString().isLength({ max: 60 }),
    body('bio').optional().isString().isLength({ max: 1000 }),
    body('photo').optional().isString().isLength({ max: 500 }),
  ],
  validate,
  (req, res) => {
    const { provider, doctor } = locate(req);
    if (!provider || !doctor) return res.status(404).json(GONE);
    for (const key of DOCTOR_SELF_FIELDS) {
      if (req.body[key] !== undefined) doctor[key] = key === 'fee' ? Number(req.body[key]) : req.body[key];
    }
    persistItem('providers', provider);
    recordAudit({ actorId: req.user.id, action: 'doctor.profile_update', entity: 'doctor', entityId: doctor.id });
    ok(res, { ...doctor }, 'Profile updated.');
  }
);

export default router;
