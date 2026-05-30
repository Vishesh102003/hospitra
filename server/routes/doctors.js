// Read-only doctor directory. Surfaces the doctors nested on providers as a
// browsable, searchable list across the marketplace. Public + read-only — no
// per-doctor booking here (that stays behind the DOCTOR_BOOKING_ENABLED flag).
//
// Diagnostic centres are excluded: they're booked as a unit, not by doctor
// (locked role model Q14). Only verified providers' doctors are listed.
import _express from 'express';
const { Router } = _express;
import { ok } from '../middleware/authz.js';
import { providers } from '../state/index.js';

const router = Router();

function flattenDoctors() {
  const out = [];
  providers.forEach((p) => {
    if (p.type === 'diagnostic') return;
    if (!(p.verified || p.status === 'verified')) return;
    (p.doctors || []).forEach((d) => {
      out.push({
        id: d.id,
        name: d.name,
        specialty: d.specialty || null,
        experience: d.experience || null,
        fee: d.fee != null ? d.fee : null,
        rating: d.rating != null ? d.rating : null,
        nmcRegistration: d.nmcRegistration || null,
        provider: {
          id: p.id,
          name: p.name,
          type: p.type,
          location: p.location || p.area || null,
          verified: Boolean(p.verified || p.status === 'verified'),
        },
      });
    });
  });
  return out;
}

router.get('/doctors', (req, res) => {
  const q = String(req.query.q || '').toLowerCase().trim();
  const specialty = String(req.query.specialty || '').toLowerCase().trim();
  const list = flattenDoctors().filter((d) =>
    (!q || `${d.name} ${d.specialty || ''} ${d.provider.name}`.toLowerCase().includes(q)) &&
    (!specialty || (d.specialty || '').toLowerCase().includes(specialty)));
  ok(res, list);
});

export default router;
