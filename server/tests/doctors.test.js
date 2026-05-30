import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';

let app;
beforeAll(async () => {
  ({ default: app } = await import('../index.js'));
});

describe('doctor directory', () => {
  it('lists doctors across verified providers with provider context + nmcRegistration', async () => {
    const r = await request(app).get('/api/marketplace/doctors');
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
    expect(r.body.data.length).toBeGreaterThan(0);
    const smith = r.body.data.find((d) => d.id === 'doc-smith');
    expect(smith).toBeTruthy();
    expect(smith.nmcRegistration).toBeTruthy();
    expect(smith.provider.id).toBe('provider-city-hospital');
    expect(smith.provider.name).toBe('Bangalore City Hospital');
  });

  it('excludes diagnostic-centre listings (booked as a unit, no doctors surfaced)', async () => {
    const r = await request(app).get('/api/marketplace/doctors');
    expect(r.body.data.every((d) => d.provider.type !== 'diagnostic')).toBe(true);
  });

  it('filters by query (name / specialty)', async () => {
    const r = await request(app).get('/api/marketplace/doctors?q=cardio');
    expect(r.status).toBe(200);
    expect(r.body.data.length).toBeGreaterThan(0);
    expect(r.body.data.every((d) => /cardio/i.test(`${d.name} ${d.specialty}`))).toBe(true);
  });

  it('is public — no auth required', async () => {
    const r = await request(app).get('/api/marketplace/doctors');
    expect(r.status).toBe(200);
  });
});
