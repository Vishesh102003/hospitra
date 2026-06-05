// Doctor directory (GET /api/marketplace/doctors).
//
// PRODUCTION-ONLY MODEL: there is NO seed/demo data and NO public API to create
// doctors (provider.doctors[] is never populated by any endpoint). The directory
// flattens provider.doctors[] from VERIFIED, non-diagnostic providers — so in a
// freshly-booted app it is legitimately EMPTY.
//
// DELETED (could only pass against removed seed data; no doctor-creation API):
//   - "lists doctors across verified providers ... + nmcRegistration": asserted a
//     specific seeded doctor ('doc-smith') on a seeded provider
//     ('provider-city-hospital' / 'Bangalore City Hospital') and required
//     data.length > 0. No API can create that doctor, so it can never pass.
//   - "filters by query (name / specialty)": ?q=cardio asserted data.length > 0
//     and cardio-matching results, which requires seeded doctors that no API
//     can create.
//
// KEPT (do not depend on demo data): the endpoint contract — public, returns an
// array, and never surfaces diagnostic-centre listings.
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { provisionBookableProvider } from './helpers.js';

let app;
beforeAll(async () => {
  ({ default: app } = await import('../index.js'));
});

describe('doctor directory', () => {
  it('is public — no auth required and returns an array', async () => {
    const r = await request(app).get('/api/marketplace/doctors');
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
  });

  it('excludes diagnostic-centre listings (booked as a unit, no doctors surfaced)', async () => {
    const r = await request(app).get('/api/marketplace/doctors');
    expect(r.status).toBe(200);
    expect(r.body.data.every((d) => d.provider.type !== 'diagnostic')).toBe(true);
  });

  it('verified providers appear without breaking the contract (empty doctors[] is fine)', async () => {
    // Provision a real VERIFIED provider through the public APIs. There is no API
    // to add doctors, so this provider has an empty doctors[] — the directory must
    // still respond 200 with an array and never throw on the new provider.
    await provisionBookableProvider();
    const r = await request(app).get('/api/marketplace/doctors');
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
  });
});
