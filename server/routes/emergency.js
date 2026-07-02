// Emergency / SOS dispatch (PRD §5.6 + §8).
// Haversine matching against verified emergency providers, top-3 returned,
// real-world notifications fan out to provider owner + caller + admin.
import _express from 'express';
const { Router } = _express;
import { validate } from '../middleware/validate.js';
import { auth, role, ok } from '../middleware/authz.js';
import { persistItem } from '../db/store.js';
import { providers, users, emergencyRequests } from '../state/index.js';
import { id, now, sosCase } from '../helpers/ids.js';
import { enrichProvider } from '../helpers/enrichers.js';
import { addNotification } from '../helpers/notifications.js';
import { emergencyRequestSchema } from '../schemas/emergency/index.js';
// `auth` is imported below the router setup — we already have `role` etc.

const router = Router();

router.post('/emergency/request', emergencyRequestSchema, validate, (req, res) => {
  const candidates = providers
    .filter((item) => item.emergency || item.ambulance || item.traumaCenter)
    .map((item) => {
      const lat = Number(req.body.lat);
      const lng = Number(req.body.lng);
      let dKm = item.distanceKm ?? 99;
      if (Number.isFinite(lat) && Number.isFinite(lng) && item.lat && item.lng) {
        const toRad = (v) => (v * Math.PI) / 180;
        const R = 6371;
        const dLat = toRad(item.lat - lat);
        const dLng = toRad(item.lng - lng);
        const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat)) * Math.cos(toRad(item.lat)) * Math.sin(dLng / 2) ** 2;
        dKm = 2 * R * Math.asin(Math.sqrt(a));
      }
      return { provider: item, distanceKm: Math.round(dKm * 10) / 10 };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const top = candidates.slice(0, 3);
  const nearest = top[0]?.provider || null;
  // Naive ETA: ~2.2 minutes per km in urban traffic. Frontend overrides with
  // Google Maps DirectionsService traffic-aware duration once it has the route.
  const etaMinutes = top[0] ? Math.max(3, Math.round(top[0].distanceKm * 2.2)) : null;

  const request = {
    id: id('emergency'),
    caseNumber: sosCase(),
    matchedProviderId: nearest?.id || null,
    matchedProviderName: nearest?.name || null,
    // V2-11: no provider phone here — coordination routes through Hospitra.
    nearbyProviders: top.map((c) => ({ id: c.provider.id, name: c.provider.name, distanceKm: c.distanceKm })),
    etaMinutes,
    need: String(req.body.need || '').slice(0, 60) || null,
    // Allowlist patient fields — never persist the raw client object.
    patient: req.body.patient && typeof req.body.patient === 'object' ? {
      name: req.body.patient.name ? String(req.body.patient.name).slice(0, 120) : null,
      age: Number.isFinite(Number(req.body.patient.age)) ? Number(req.body.patient.age) : null,
      gender: req.body.patient.gender ? String(req.body.patient.gender).slice(0, 20) : null,
      phone: req.body.patient.phone ? String(req.body.patient.phone).slice(0, 20) : null,
    } : null,
    location: req.body.location || null,
    lat: Number.isFinite(Number(req.body.lat)) ? Number(req.body.lat) : null,
    lng: Number.isFinite(Number(req.body.lng)) ? Number(req.body.lng) : null,
    symptoms: String(req.body.symptoms || '').slice(0, 1000),
    contactPhone: req.body.contactPhone || null,
    emergencyContact: req.body.emergencyContact || null,
    status: 'alert_sent',
    createdAt: now(),
  };
  emergencyRequests.unshift(request);
  // F5: bound in-memory growth — keep the most recent N. splice() on the
  // proxy also removes the dropped docs from Mongo.
  if (emergencyRequests.length > 5000) emergencyRequests.splice(5000);

  if (nearest?.ownerUserId) {
    addNotification(
      nearest.ownerUserId,
      `🚨 Emergency dispatch ${request.caseNumber}`,
      `Inbound patient ${request.patient?.name || 'unknown'} — ${request.symptoms || 'no details'}. ETA ${etaMinutes || '?'} min.`,
      'SMS',
    );
    addNotification(nearest.ownerUserId, 'Emergency assigned', `${request.caseNumber} routed to your facility.`, 'Dashboard');
  }
  if (request.contactPhone) {
    const callerDigits = String(request.contactPhone).replace(/\D/g, '').slice(-10);
    const caller = users.find((u) => String(u.phone || '').replace(/\D/g, '').endsWith(callerDigits));
    if (caller) {
      addNotification(
        caller.id,
        'Emergency help dispatched',
        `${nearest?.name || 'Nearest hospital'} alerted. ETA ${etaMinutes || '?'} min. Stay on the line.`,
        'WhatsApp',
      );
    }
  }
  const admin = users.find((u) => u.role === 'admin');
  if (admin) addNotification(admin.id, `Emergency SOS ${request.caseNumber}`, `${nearest?.name || 'No provider matched'} — ${request.symptoms?.slice(0, 80) || ''}.`, 'Dashboard');

  ok(res, { request, nearest: nearest ? enrichProvider(nearest) : null, etaMinutes, alternatives: top.slice(1).map((c) => enrichProvider(c.provider)) }, 'Emergency alert created.', 201);
});

// Public: ambulance-equipped providers to DISPLAY on the lead-capture surface.
// Phone-free (enrichProvider strips it); this is discovery, not live dispatch.
router.get('/ambulance/providers', (req, res) => {
  const list = providers
    .filter((p) => p.ambulance && (p.verified || p.status === 'verified'))
    .map((p) => {
      const e = enrichProvider(p);
      return { id: e.id, name: e.name, type: e.type, location: e.location || e.area || null, area: e.area || null, rating: e.rating ?? null, emergency: !!e.emergency, traumaCenter: !!e.traumaCenter };
    });
  ok(res, list);
});

// Look up a specific case. Requires auth + ownership: only the caller, the
// matched provider's owner, or an admin can view the case (SOS data includes
// PHI — symptoms, contact phone, GPS — so it can't be world-readable).
router.get('/emergency/:caseNumber', auth, (req, res) => {
  const found = emergencyRequests.find((item) => item.caseNumber === req.params.caseNumber || item.id === req.params.caseNumber);
  if (!found) return res.status(404).json({ success: false, message: 'Emergency request not found.' });
  const provider = providers.find((item) => item.id === found.matchedProviderId);
  // Ownership check — return 404 (not 403) to avoid leaking case existence.
  const callerDigits = String(found.contactPhone || '').replace(/\D/g, '').slice(-10);
  const userDigits = String(req.user.phone || '').replace(/\D/g, '').slice(-10);
  const isCaller = callerDigits && userDigits && callerDigits === userDigits;
  const isMatchedProvider = provider?.ownerUserId === req.user.id;
  const isAdmin = req.user.role === 'admin';
  if (!isCaller && !isMatchedProvider && !isAdmin) {
    return res.status(404).json({ success: false, message: 'Emergency request not found.' });
  }
  ok(res, { ...found, provider: provider ? enrichProvider(provider) : null });
});

// Admin acknowledges dispatch — decrements emergency bed count.
router.patch('/admin/emergency/:caseNumber/acknowledge', auth, role('admin', 'provider'), (req, res) => {
  const found = emergencyRequests.find((e) => e.caseNumber === req.params.caseNumber);
  if (!found) return res.status(404).json({ success: false, message: 'Emergency request not found.' });
  const provider = providers.find((p) => p.id === found.matchedProviderId);
  if (req.user.role !== 'admin' && provider?.ownerUserId !== req.user.id) {
    return res.status(404).json({ success: false, message: 'Emergency request not found.' });
  }
  if (found.status === 'acknowledged') return ok(res, found, 'Already acknowledged.');
  found.status = 'acknowledged';
  found.acknowledgedAt = now();
  persistItem('emergencyRequests', found);
  if (provider?.bedAvailability?.emergency > 0) {
    provider.bedAvailability = { ...provider.bedAvailability, emergency: provider.bedAvailability.emergency - 1 };
    provider.bedsUpdatedAt = now();
    persistItem('providers', provider);
  }
  ok(res, found, 'Acknowledged.');
});

export default router;
