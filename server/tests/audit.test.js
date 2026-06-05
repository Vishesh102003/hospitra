import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../index.js';
import { BASE, loginAdmin, registerPatient, provisionBookableProvider, createBooking } from './helpers.js';

let adminToken;
let patientToken;

beforeAll(async () => {
  adminToken = await loginAdmin();
  patientToken = (await registerPatient()).token;
});

describe('PHI/auth audit log (DPDP §8)', () => {
  it('requires admin to read the audit log', async () => {
    const anon = await request(app).get('/api/marketplace/admin/audit-log');
    expect(anon.status).toBe(401);
    const patient = await request(app).get('/api/marketplace/admin/audit-log').set('Authorization', `Bearer ${patientToken}`);
    expect(patient.status).toBe(403);
  });

  it('records auth.login entries (actor + action + entity id only, no secrets)', async () => {
    // The beforeAll logins above already produced auth.login audit entries.
    const r = await request(app).get('/api/marketplace/admin/audit-log').set('Authorization', `Bearer ${adminToken}`);
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data.items)).toBe(true);
    const login = r.body.data.items.find((e) => e.action === 'auth.login');
    expect(login).toBeTruthy();
    expect(login.actorId).toBeTruthy();
    expect(login.entity).toBe('user');
    // never logs secrets/PII values
    expect(JSON.stringify(login)).not.toMatch(/password123/);
  });

  it('records booking.create when a booking is made', async () => {
    // Provision a verified provider + service through the real APIs, then book.
    const { providerId, serviceId } = await provisionBookableProvider();
    const booking = await createBooking(patientToken, { providerId, serviceId });
    expect(booking.status).toBeLessThan(400);
    const r = await request(app).get(`${BASE}/admin/audit-log`).set('Authorization', `Bearer ${adminToken}`);
    expect(r.body.data.items.some((e) => e.action === 'booking.create' && e.entity === 'booking')).toBe(true);
  });
});
