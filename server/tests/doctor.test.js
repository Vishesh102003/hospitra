import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../index.js';
import { BASE, bearer, provisionBookableProvider, registerPatient, createBooking, uniq } from './helpers.js';

// Provision a verified provider + a doctor with a login (returns the invite).
async function provisionDoctorLogin(share = 40) {
  const { providerToken, providerId, serviceId, adminToken } = await provisionBookableProvider();
  const email = `doc-${uniq()}@example.test`;
  const add = await request(app).post(`${BASE}/provider/doctors`).set(bearer(providerToken))
    .send({ name: 'Dr Login', specialty: 'Cardiology', email, revenueSharePercent: share });
  const doctorId = add.body.data.id;
  const invite = await request(app).post(`${BASE}/provider/doctors/${doctorId}/invite`).set(bearer(providerToken));
  return { providerToken, providerId, serviceId, adminToken, doctorId, email, invite };
}

describe('doctor login accounts', () => {
  it('provider invites a doctor → doctor logs in to /doctor-dashboard with forced reset', async () => {
    const { invite, email } = await provisionDoctorLogin();
    expect(invite.status).toBe(200);
    expect(invite.body.data.temporaryPassword).toMatch(/^Hosp-/);
    const login = await request(app).post(`${BASE}/auth/login`).send({ email, password: invite.body.data.temporaryPassword });
    expect(login.status).toBe(200);
    expect(login.body.data.user.role).toBe('doctor');
    expect(login.body.data.user.mustChangePassword).toBe(true);
    expect(login.body.data.dashboardPath).toBe('/doctor-dashboard');
  });

  it('inviting a doctor with no email is rejected (400)', async () => {
    const { providerToken } = await provisionBookableProvider();
    const add = await request(app).post(`${BASE}/provider/doctors`).set(bearer(providerToken)).send({ name: 'No Email Doc' });
    const r = await request(app).post(`${BASE}/provider/doctors/${add.body.data.id}/invite`).set(bearer(providerToken));
    expect(r.status).toBe(400);
  });

  it('earnings = amount × share over confirmed bookings; doctor cannot change own share', async () => {
    const { providerToken, providerId, serviceId, doctorId, email, invite } = await provisionDoctorLogin(40);
    const patient = await registerPatient();
    const booking = await createBooking(patient.token, { providerId, serviceId, doctorId });
    expect(booking.status).toBeLessThan(400);
    const amount = booking.body.data.amount;
    // provider confirms it so it counts toward earnings
    const conf = await request(app).patch(`${BASE}/provider/bookings/${booking.body.data.id}/status`).set(bearer(providerToken)).send({ status: 'confirmed' });
    expect(conf.status).toBe(200);

    const login = await request(app).post(`${BASE}/auth/login`).send({ email, password: invite.body.data.temporaryPassword });
    const dToken = login.body.data.token;
    const dash = await request(app).get(`${BASE}/doctor/dashboard`).set(bearer(dToken));
    expect(dash.status).toBe(200);
    expect(dash.body.data.bookings.length).toBe(1);
    expect(dash.body.data.earnings.revenueSharePercent).toBe(40);
    expect(dash.body.data.earnings.total).toBe(Math.round(amount * 0.4));

    // doctor edits own profile but CANNOT change their revenue share
    const upd = await request(app).patch(`${BASE}/doctor/profile`).set(bearer(dToken)).send({ specialty: 'Neurology', revenueSharePercent: 99 });
    expect(upd.status).toBe(200);
    expect(upd.body.data.specialty).toBe('Neurology');
    expect(upd.body.data.revenueSharePercent).toBe(40);
  });
});
