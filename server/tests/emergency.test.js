import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';

let app, token;
beforeAll(async () => {
  ({ default: app } = await import('../index.js'));
  const r = await request(app)
    .post('/api/marketplace/auth/login')
    .send({ email: 'patient@hospitra.com', password: 'password123' });
  token = r.body.data?.token;
});

describe('/emergency', () => {
  it('matches the nearest hospital by haversine and returns ETA', async () => {
    const r = await request(app)
      .post('/api/marketplace/emergency/request')
      .send({
        lat: 12.97,
        lng: 77.60,
        symptoms: 'severe chest pain',
        contactPhone: '+919876543210',
      });
    expect(r.status).toBe(201);
    expect(r.body.data.request.caseNumber).toMatch(/^SOS\d{6}$/);
    expect(r.body.data.nearest).toBeTruthy();
    expect(r.body.data.nearest.emergency).toBe(true);
    expect(typeof r.body.data.etaMinutes).toBe('number');
    expect(r.body.data.etaMinutes).toBeGreaterThan(0);
  });

  it('returns top-3 alternative providers', async () => {
    const r = await request(app)
      .post('/api/marketplace/emergency/request')
      .send({ lat: 12.97, lng: 77.60, symptoms: 'fracture' });
    expect(r.status).toBe(201);
    expect(Array.isArray(r.body.data.alternatives)).toBe(true);
  });

  it('does not leak provider phone in nearbyProviders (V2-11)', async () => {
    const r = await request(app)
      .post('/api/marketplace/emergency/request')
      .send({ lat: 12.97, lng: 77.60, symptoms: 'chest pain' });
    expect(r.status).toBe(201);
    expect(r.body.data.request.nearbyProviders.length).toBeGreaterThan(0);
    expect(r.body.data.request.nearbyProviders.every((p) => p.phone === undefined)).toBe(true);
  });

  it('captures an ambulance lead with need=ambulance', async () => {
    const r = await request(app)
      .post('/api/marketplace/emergency/request')
      .send({ need: 'ambulance', contactPhone: '+919812345678', location: 'HSR Layout' });
    expect(r.status).toBe(201);
    expect(r.body.data.request.need).toBe('ambulance');
  });

  it('lists ambulance-equipped providers (public, phone-free)', async () => {
    const r = await request(app).get('/api/marketplace/ambulance/providers');
    expect(r.status).toBe(200);
    expect(r.body.data.length).toBeGreaterThan(0);
    expect(r.body.data.every((p) => p.phone === undefined)).toBe(true);
  });

  it('rejects out-of-range latitude', async () => {
    const r = await request(app)
      .post('/api/marketplace/emergency/request')
      .send({ lat: 999, lng: 0, symptoms: 'x' });
    expect(r.status).toBe(400);
  });

  it('case lookup requires auth (401 without token)', async () => {
    const r = await request(app).get('/api/marketplace/emergency/SOS000000');
    expect(r.status).toBe(401);
  });

  it('case lookup returns 404 for unknown id (authenticated)', async () => {
    const r = await request(app)
      .get('/api/marketplace/emergency/SOS000000')
      .set('Authorization', `Bearer ${token}`);
    expect(r.status).toBe(404);
  });
});
