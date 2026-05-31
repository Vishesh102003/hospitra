// Insurance DISPLAY surface — built DARK behind INSURANCE_DISPLAY_ENABLED.
// Display-only (Implementation A): a personal policy wallet + a curated cashless
// network list. NO claim submission, NO premium, NO aggregator — stays outside
// the IRDAI Web Aggregator definition. See helpers/insurance.js.
import _express from 'express';
const { Router } = _express;
import _ev from 'express-validator';
const { body } = _ev;
import { validate } from '../middleware/validate.js';
import { auth, ok } from '../middleware/authz.js';
import { persistItem } from '../db/store.js';
import { featureFlags, insurancePolicies } from '../state/index.js';
import { id, now } from '../helpers/ids.js';
import { flagEnabled } from '../helpers/flags.js';
import { recordAudit } from '../helpers/audit.js';
import { CASHLESS_NETWORK, maskPolicyNumber } from '../helpers/insurance.js';

const router = Router();

const insuranceEnabled = () => flagEnabled('INSURANCE_DISPLAY_ENABLED', featureFlags);
const DISABLED = { success: false, message: 'Insurance features are not enabled yet.' };

// Never returns the raw policy number — masked to last 4 (PHI minimisation).
function publicPolicy(p) {
  return { id: p.id, insurer: p.insurer, policyNumber: maskPolicyNumber(p.policyNumber), documentRef: p.documentRef || null, createdAt: p.createdAt };
}

// Curated cashless network for the in-network badge (display only).
router.get('/insurance/network', (req, res) => {
  if (!insuranceEnabled()) return res.status(503).json(DISABLED);
  ok(res, { insurers: CASHLESS_NETWORK, note: 'In-network hospitals. Bring your policy card — cashless is processed by the hospital directly.' });
});

router.get('/insurance/policies', auth, (req, res) => {
  if (!insuranceEnabled()) return res.status(503).json(DISABLED);
  ok(res, insurancePolicies.filter((p) => p.userId === req.user.id).map(publicPolicy));
});

router.post('/insurance/policies', auth,
  [
    body('insurer').isString().trim().isLength({ min: 2, max: 100 }).withMessage('Insurer required.'),
    body('policyNumber').isString().trim().isLength({ min: 2, max: 60 }).withMessage('Policy number required.'),
    body('documentRef').optional().isString().isLength({ max: 300 }),
  ],
  validate,
  async (req, res) => {
    if (!insuranceEnabled()) return res.status(503).json(DISABLED);
    const rec = {
      id: id('policy'),
      userId: req.user.id,
      insurer: req.body.insurer.trim(),
      policyNumber: req.body.policyNumber.trim(), // PHI — mask on read, encrypt at rest in prod
      documentRef: req.body.documentRef || null,
      createdAt: now(),
    };
    insurancePolicies.unshift(rec);
    await persistItem('insurancePolicies', rec); // durable before 200 (PHI)
    recordAudit({ actorId: req.user.id, action: 'insurance.policy_add', entity: 'insurancePolicy', entityId: rec.id });
    ok(res, publicPolicy(rec), 'Policy saved to your wallet.', 201);
  }
);

router.delete('/insurance/policies/:id', auth, async (req, res) => {
  if (!insuranceEnabled()) return res.status(503).json(DISABLED);
  const idx = insurancePolicies.findIndex((p) => p.id === req.params.id && p.userId === req.user.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Policy not found.' });
  const [removed] = insurancePolicies.splice(idx, 1);
  recordAudit({ actorId: req.user.id, action: 'insurance.policy_remove', entity: 'insurancePolicy', entityId: removed?.id || req.params.id });
  ok(res, null, 'Policy removed.');
});

export default router;
