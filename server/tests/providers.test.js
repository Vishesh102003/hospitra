import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';

let app;
let patientToken;
let providerToken;

beforeAll(async () => {
  ({ default: app } = await import('../index.js'));
  const patient = await request(app)
    .post('/api/marketplace/auth/login')
    .send({ email: 'patient@hospitra.com', password: 'password123' });
  patientToken = patient.body.data.token;
  const provider = await request(app)
    .post('/api/marketplace/auth/login')
    .send({ email: 'provider@hospitra.com', password: 'password123' });
  providerToken = provider.body.data.token;
});

describe('provider phone hiding (V2-11 CRITICAL RULE)', () => {
  it('does not expose phone on a public provider detail', async () => {
    const r = await request(app).get('/api/marketplace/providers/provider-city-hospital');
    expect(r.status).toBe(200);
    expect(r.body.data.name).toBe('Bangalore City Hospital'); // sanity: real record
    expect(r.body.data.phone).toBeUndefined();
  });

  it('does not expose phone on the public provider list', async () => {
    const r = await request(app).get('/api/marketplace/providers');
    expect(r.status).toBe(200);
    const list = r.body.data.items || r.body.data;
    expect(list.every((p) => p.phone === undefined)).toBe(true);
  });

  it('does not leak provider phone through a patient booking', async () => {
    const r = await request(app)
      .post('/api/marketplace/bookings')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        providerId: 'provider-city-hospital',
        serviceId: 'svc-cardio-consult',
        date: '2026-09-01',
        slot: '11:00 AM',
        paymentMethod: 'UPI',
      });
    expect(r.status).toBe(201);
    expect(r.body.data.provider).toBeTruthy();
    expect(r.body.data.provider.phone).toBeUndefined();
  });

  it('DOES expose phone to the provider on their own dashboard', async () => {
    const r = await request(app)
      .get('/api/marketplace/provider/dashboard')
      .set('Authorization', `Bearer ${providerToken}`);
    expect(r.status).toBe(200);
    expect(r.body.data.provider.phone).toBeTruthy();
  });
});
