// Bed availability — providers update their live ICU / general / emergency
// counts so patients + SOS dispatch see real data.
import _express from 'express';
const { Router } = _express;
import { validate } from '../middleware/validate.js';
import { auth, role, ok } from '../middleware/authz.js';
import { persistItem } from '../db/store.js';
import { providers } from '../state/index.js';
import { now } from '../helpers/ids.js';
import { enrichProvider } from '../helpers/enrichers.js';
import { resolveActingProvider } from '../helpers/providerLookup.js';
import { bedsSchema } from '../schemas/provider/index.js';

const router = Router();

router.patch('/provider/beds', auth, role('provider', 'admin'), bedsSchema, validate, (req, res) => {
  const provider = resolveActingProvider(req, providers);
  if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
  if (provider.type !== 'hospital') {
    return res.status(400).json({ success: false, message: 'Bed counts only apply to hospitals.' });
  }
  const current = provider.bedAvailability || { icu: 0, general: 0, emergency: 0 };
  provider.bedAvailability = {
    icu: req.body.icu ?? current.icu ?? 0,
    general: req.body.general ?? current.general ?? 0,
    emergency: req.body.emergency ?? current.emergency ?? 0,
  };
  provider.bedsUpdatedAt = now();
  persistItem('providers', provider);
  ok(res, enrichProvider(provider), 'Bed availability updated.');
});

export default router;
