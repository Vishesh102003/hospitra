// Feature-flag (kill-switch) endpoints.
//
// • GET  /flags             — public: enabled-state of public flags so the SPA
//                             can hide dark surfaces. Never leaks server-only flags.
// • GET  /admin/flags       — admin: full flag list incl. non-public + metadata.
// • GET  /admin/flags/audit — admin: recent flip history.
// • PATCH /admin/flags/:key — admin: flip one flag (audited).
//
// The env kill-switch HOSPITRA_DISABLE_ALL_FLAGGED overrides stored state in
// flagEnabled()/publicFlags() — see helpers/flags.js.
import _express from 'express';
const { Router } = _express;
import _ev from 'express-validator';
const { body } = _ev;
import { validate } from '../middleware/validate.js';
import { auth, role, ok } from '../middleware/authz.js';
import { persistItem } from '../db/store.js';
import { featureFlags, featureFlagAudit } from '../state/index.js';
import { id, now } from '../helpers/ids.js';
import { FLAG_KEYS, FLAG_DEFINITIONS, publicFlags } from '../helpers/flags.js';

const router = Router();

router.get('/flags', (req, res) => ok(res, publicFlags(featureFlags)));

router.get('/admin/flags', auth, role('admin'), (req, res) => {
  ok(res, featureFlags.map((f) => ({ ...f })));
});

router.get('/admin/flags/audit', auth, role('admin'), (req, res) => {
  ok(res, featureFlagAudit.slice(0, 100));
});

router.patch('/admin/flags/:key', auth, role('admin'),
  [body('enabled').isBoolean().withMessage('enabled must be a boolean.')],
  validate,
  async (req, res) => {
    const key = String(req.params.key);
    if (!FLAG_KEYS.includes(key)) return res.status(404).json({ success: false, message: 'Unknown feature flag.' });
    const enabled = req.body.enabled === true || req.body.enabled === 'true';

    let flag = featureFlags.find((f) => f.key === key);
    if (!flag) {
      // No stored row yet (flag added after first seed) — materialise from the
      // definition so the admin flip persists.
      const def = FLAG_DEFINITIONS.find((d) => d.key === key);
      flag = { key, enabled: def.default, description: def.description, public: def.public, updatedAt: null, updatedBy: null };
      featureFlags.push(flag);
    }
    flag.enabled = enabled;
    flag.updatedAt = now();
    flag.updatedBy = req.user.id;
    await persistItem('featureFlags', flag);

    featureFlagAudit.unshift({
      id: id('flagaudit'),
      key,
      enabled,
      actorId: req.user.id,
      actorName: req.user.name,
      at: now(),
    });
    if (featureFlagAudit.length > 2000) featureFlagAudit.splice(2000); // cap (log-like)

    ok(res, { ...flag }, `Flag ${key} ${enabled ? 'enabled' : 'disabled'}.`);
  }
);

export default router;
