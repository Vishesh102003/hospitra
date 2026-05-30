// IP-geolocation endpoint. Public (the SPA calls it on first load, pre-login)
// and stateless — resolves the caller's city for a sensible location default
// and persists nothing. Degrades to DEFAULT_CITY when IP-geo isn't configured.
import _express from 'express';
const { Router } = _express;
import { ok } from '../middleware/authz.js';
import { clientIp, resolveCity, DEFAULT_CITY } from '../helpers/geo.js';

const router = Router();

router.get('/geo/location', async (req, res) => {
  const geo = await resolveCity(clientIp(req));
  ok(res, {
    detected: geo,                              // full record, or null if unavailable
    city: (geo && geo.city) || DEFAULT_CITY,    // always a usable city
    source: geo && geo.city ? 'ip' : 'default',
  });
});

export default router;
