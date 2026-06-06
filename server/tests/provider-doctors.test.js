import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../index.js';
import { BASE, bearer, provisionBookableProvider, registerPatient, createBooking, uniq } from './helpers.js';

describe('provider doctor roster', () => {
  it('adds a doctor (with revenue share) → appears in /doctors + bookable by doctorId', async () => {
    const { providerToken, providerId, serviceId } = await provisionBookableProvider();
    const add = await request(app).post(`${BASE}/provider/doctors`).set(bearer(providerToken))
      .send({ name: `Dr ${uniq()}`, specialty: 'Cardiology', fee: 600, revenueSharePercent: 40, email: `doc-${uniq()}@example.test` });
    expect(add.status).toBe(201);
    expect(add.body.data.revenueSharePercent).toBe(40);
    expect(add.body.data.userId).toBe(null); // not invited yet
    const doctorId = add.body.data.id;

    // verified provider's doctor shows in the public directory
    const dir = await request(app).get(`${BASE}/doctors`);
    expect(dir.status).toBe(200);
    expect(dir.body.data.some((d) => d.id === doctorId)).toBe(true);

    // bookable against that doctor
    const patient = await registerPatient();
    const booking = await createBooking(patient.token, { providerId, serviceId, doctorId });
    expect(booking.status).toBeLessThan(400);
    expect(booking.body.data.doctorId).toBe(doctorId);
  });

  it("a provider cannot touch another provider's doctor (404)", async () => {
    const a = await provisionBookableProvider();
    const add = await request(app).post(`${BASE}/provider/doctors`).set(bearer(a.providerToken)).send({ name: 'Dr A' });
    const doctorId = add.body.data.id;
    const b = await provisionBookableProvider();
    const r = await request(app).patch(`${BASE}/provider/doctors/${doctorId}`).set(bearer(b.providerToken)).send({ specialty: 'Hacked' });
    expect(r.status).toBe(404);
  });

  it('edits and removes a doctor', async () => {
    const { providerToken } = await provisionBookableProvider();
    const add = await request(app).post(`${BASE}/provider/doctors`).set(bearer(providerToken)).send({ name: 'Dr Temp', revenueSharePercent: 10 });
    const id = add.body.data.id;
    const upd = await request(app).patch(`${BASE}/provider/doctors/${id}`).set(bearer(providerToken)).send({ revenueSharePercent: 55, specialty: 'Ortho' });
    expect(upd.status).toBe(200);
    expect(upd.body.data.revenueSharePercent).toBe(55);
    const del = await request(app).delete(`${BASE}/provider/doctors/${id}`).set(bearer(providerToken));
    expect(del.status).toBe(200);
  });
});
