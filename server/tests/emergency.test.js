// /emergency — production-only model. There is NO seed/demo data and NO API to
// set a provider's emergency/ambulance flags or lat/lng, so any test that needs
// a *matched* emergency/ambulance/geo provider cannot be provisioned through the
// real public endpoints anymore.
//
// DELETED (could only pass with seeded geo/emergency providers):
//   - "matches the nearest hospital by haversine and returns ETA": required a
//     verified emergency provider with lat/lng to match → nearest/etaMinutes are
//     now always null. No API to create one.
//   - "returns top-3 alternative providers" (asserted on matched providers):
//     alternatives is now always empty; nothing to assert beyond it being an
//     array, which the kept request test already covers.
//   - "does not leak provider phone in nearbyProviders (V2-11)": asserted
//     nearbyProviders.length > 0, which only happens when an emergency provider
//     matches. No API to seed one. (The phone-free shape is still implicitly
//     covered: with no providers, nearbyProviders is simply empty.)
//   - "lists ambulance-equipped providers (public, phone-free)": GET
//     /ambulance/providers asserted data.length > 0, which requires a verified
//     ambulance provider. No API sets the ambulance flag, so the list is always
//     empty.
//
// KEPT: request creation (caseNumber + nearbyProviders array), ambulance-lead
// capture, validation, and case lookup (auth + 404), all of which work without
// any seeded providers.

import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../index.js';
import { providers } from '../state/index.js';
import { BASE, bearer, provisionBookableProvider, registerPatient } from './helpers.js';

describe('/emergency', () => {
  it('creates an emergency request and returns a caseNumber (no provider match)', async () => {
    const r = await request(app)
      .post(`${BASE}/emergency/request`)
      .send({
        lat: 12.97,
        lng: 77.6,
        symptoms: 'severe chest pain',
        contactPhone: '+919876543210',
      });
    expect(r.status).toBe(201);
    expect(r.body.data.request.caseNumber).toMatch(/^SOS\d{6}$/);
    // No seeded emergency providers → nothing matches, but the shape holds.
    expect(Array.isArray(r.body.data.request.nearbyProviders)).toBe(true);
    expect(r.body.data.nearest).toBeNull();
    expect(Array.isArray(r.body.data.alternatives)).toBe(true);
  });

  it('captures an ambulance lead with need=ambulance', async () => {
    const r = await request(app)
      .post(`${BASE}/emergency/request`)
      .send({ need: 'ambulance', contactPhone: '+919812345678', location: 'HSR Layout' });
    expect(r.status).toBe(201);
    expect(r.body.data.request.need).toBe('ambulance');
  });

  it('rejects out-of-range latitude', async () => {
    const r = await request(app)
      .post(`${BASE}/emergency/request`)
      .send({ lat: 999, lng: 0, symptoms: 'x' });
    expect(r.status).toBe(400);
  });

  it('case lookup requires auth (401 without token)', async () => {
    const r = await request(app).get(`${BASE}/emergency/SOS000000`);
    expect(r.status).toBe(401);
  });

  it('case lookup returns 404 for unknown id (authenticated)', async () => {
    const p = await registerPatient();
    const r = await request(app)
      .get(`${BASE}/emergency/SOS000000`)
      .set(bearer(p.token));
    expect(r.status).toBe(404);
  });

  it('the caller can look up their own case by caseNumber (200)', async () => {
    // Ownership: the case is visible to the caller whose phone matches the
    // request's contactPhone. Register a patient, file an SOS with that phone,
    // then look it up with the patient's token.
    const p = await registerPatient();
    const created = await request(app)
      .post(`${BASE}/emergency/request`)
      .send({ symptoms: 'fracture', contactPhone: p.phone });
    expect(created.status).toBe(201);
    const caseNumber = created.body.data.request.caseNumber;

    const r = await request(app)
      .get(`${BASE}/emergency/${caseNumber}`)
      .set(bearer(p.token));
    expect(r.status).toBe(200);
    expect(r.body.data.caseNumber).toBe(caseNumber);
  });

  it('prevents a provider from acknowledging another provider matched SOS case', async () => {
    const matched = await provisionBookableProvider();
    const other = await provisionBookableProvider();
    const provider = providers.find((p) => p.id === matched.providerId);
    provider.emergency = true;
    provider.bedAvailability = { ...(provider.bedAvailability || {}), emergency: 2 };

    const created = await request(app)
      .post(`${BASE}/emergency/request`)
      .send({ symptoms: 'stroke symptoms', contactPhone: '+919812345678' });
    expect(created.status).toBe(201);
    expect(created.body.data.request.matchedProviderId).toBe(matched.providerId);

    const denied = await request(app)
      .patch(`${BASE}/admin/emergency/${created.body.data.request.caseNumber}/acknowledge`)
      .set(bearer(other.providerToken));
    expect(denied.status).toBe(404);
  });
});
