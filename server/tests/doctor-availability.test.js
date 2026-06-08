import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../index.js';
import { BASE, bearer, provisionBookableProvider, registerPatient, createBooking, uniq } from './helpers.js';

// Add a doctor to a provider with a consultation length + daily window(s).
async function addDoctor(providerToken, body = {}) {
  const r = await request(app).post(`${BASE}/provider/doctors`).set(bearer(providerToken))
    .send({ name: 'Dr Slots', specialty: 'Cardiology', consultationMinutes: 30, availabilityWindows: [{ start: '09:00', end: '12:00' }], ...body });
  return r;
}
const slots = (providerId, doctorId, date = '2030-01-15') =>
  request(app).get(`${BASE}/providers/${providerId}/doctors/${doctorId}/slots?date=${date}`);

describe('doctor availability + slot booking', () => {
  it('generates slots from window ÷ consultation length', async () => {
    const { providerToken, providerId } = await provisionBookableProvider();
    const add = await addDoctor(providerToken); // 09:00–12:00 @ 30min
    expect(add.status).toBe(201);
    const r = await slots(providerId, add.body.data.id);
    expect(r.status).toBe(200);
    expect(r.body.data.consultationMinutes).toBe(30);
    expect(r.body.data.slots).toEqual(['09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM']);
  });

  it('a 15-min length doubles the slots; multiple windows concatenate', async () => {
    const { providerToken, providerId } = await provisionBookableProvider();
    const add = await addDoctor(providerToken, {
      consultationMinutes: 15,
      availabilityWindows: [{ start: '09:00', end: '10:00' }, { start: '17:00', end: '17:30' }],
    });
    const r = await slots(providerId, add.body.data.id);
    // 09:00–10:00 @15 = 4 slots; 17:00–17:30 @15 = 2 slots
    expect(r.body.data.slots).toEqual(['09:00 AM', '09:15 AM', '09:30 AM', '09:45 AM', '05:00 PM', '05:15 PM']);
  });

  it('a booked slot disappears from availability and double-booking is blocked (409)', async () => {
    const { providerToken, providerId, serviceId } = await provisionBookableProvider();
    const add = await addDoctor(providerToken);
    const doctorId = add.body.data.id;
    const patient = await registerPatient();

    const b1 = await createBooking(patient.token, { providerId, serviceId, doctorId, date: '2030-01-15', slot: '09:30 AM' });
    expect(b1.status).toBe(201);
    expect(b1.body.data.doctorId).toBe(doctorId);
    expect(b1.body.data.doctor?.name).toBe('Dr Slots'); // enrichBooking embeds the doctor

    const after = await slots(providerId, doctorId);
    expect(after.body.data.slots).not.toContain('09:30 AM');
    expect(after.body.data.slots).toContain('09:00 AM');

    const patient2 = await registerPatient();
    const clash = await createBooking(patient2.token, { providerId, serviceId, doctorId, date: '2030-01-15', slot: '09:30 AM' });
    expect(clash.status).toBe(409);
  });

  it('rejects a slots request without a valid date (400)', async () => {
    const { providerToken, providerId } = await provisionBookableProvider();
    const add = await addDoctor(providerToken);
    const r = await request(app).get(`${BASE}/providers/${providerId}/doctors/${add.body.data.id}/slots`);
    expect(r.status).toBe(400);
  });

  it('the provider can update a doctor\'s availability; the doctor cannot', async () => {
    const { providerToken, providerId } = await provisionBookableProvider();
    const email = `doc-${uniq()}@example.test`;
    const add = await addDoctor(providerToken, { email });
    const doctorId = add.body.data.id;

    // Provider widens the window → slots regenerate.
    const upd = await request(app).patch(`${BASE}/provider/doctors/${doctorId}`).set(bearer(providerToken))
      .send({ availabilityWindows: [{ start: '09:00', end: '10:00' }] });
    expect(upd.status).toBe(200);
    expect((await slots(providerId, doctorId)).body.data.slots).toEqual(['09:00 AM', '09:30 AM']);

    // Doctor logs in and tries to change their own availability — it's ignored.
    const invite = await request(app).post(`${BASE}/provider/doctors/${doctorId}/invite`).set(bearer(providerToken));
    const login = await request(app).post(`${BASE}/auth/login`).send({ email, password: invite.body.data.temporaryPassword });
    const dToken = login.body.data.token;
    const selfEdit = await request(app).patch(`${BASE}/doctor/profile`).set(bearer(dToken))
      .send({ specialty: 'Neurology', consultationMinutes: 5, availabilityWindows: [{ start: '00:00', end: '23:00' }] });
    expect(selfEdit.status).toBe(200);
    expect(selfEdit.body.data.specialty).toBe('Neurology'); // allowed field applied
    expect(selfEdit.body.data.consultationMinutes).toBe(30); // provider-only field unchanged
    // Availability unchanged → still the provider's 09:00–10:00 @30.
    expect((await slots(providerId, doctorId)).body.data.slots).toEqual(['09:00 AM', '09:30 AM']);
  });

  it('a doctor booking is charged the doctor consult fee, not the service price', async () => {
    const { providerToken, providerId, serviceId } = await provisionBookableProvider({ service: { price: 500 } });
    const add = await addDoctor(providerToken, { fee: 750 }); // fee differs from service price
    const patient = await registerPatient();
    const booking = await createBooking(patient.token, { providerId, serviceId, doctorId: add.body.data.id, slot: '09:00 AM' });
    expect(booking.status).toBe(201);
    expect(booking.body.data.amount).toBe(750);
  });

  it('public storefront exposes doctor availability but NOT email or revenue share', async () => {
    const { providerToken, providerId } = await provisionBookableProvider();
    await addDoctor(providerToken, { email: `secret-${uniq()}@example.test`, revenueSharePercent: 55, fee: 600 });
    const r = await request(app).get(`${BASE}/providers/${providerId}`); // public, no auth
    expect(r.status).toBe(200);
    const doc = r.body.data.doctors[0];
    expect(doc.name).toBe('Dr Slots');
    expect(doc.fee).toBe(600);
    expect(doc.consultationMinutes).toBe(30);
    expect(Array.isArray(doc.availabilityWindows)).toBe(true);
    expect(doc.email).toBeUndefined();
    expect(doc.revenueSharePercent).toBeUndefined();
    expect(doc.userId).toBeUndefined();
  });

  it('a doctor with no published availability returns no slots', async () => {
    const { providerToken, providerId } = await provisionBookableProvider();
    const add = await request(app).post(`${BASE}/provider/doctors`).set(bearer(providerToken)).send({ name: 'Unconfigured Doc' });
    const r = await slots(providerId, add.body.data.id);
    expect(r.status).toBe(200);
    expect(r.body.data.slots).toEqual([]);
  });

  it('slots for a past date come back empty', async () => {
    const { providerToken, providerId } = await provisionBookableProvider();
    const add = await addDoctor(providerToken);
    const r = await slots(providerId, add.body.data.id, '2020-01-01');
    expect(r.status).toBe(200);
    expect(r.body.data.slots).toEqual([]);
  });
});

// Booking-integrity guards surfaced by the slot-booking review.
describe('booking integrity guards', () => {
  it("rejects a service that belongs to a different provider (404)", async () => {
    const a = await provisionBookableProvider();
    const b = await provisionBookableProvider();
    const patient = await registerPatient();
    const r = await createBooking(patient.token, { providerId: a.providerId, serviceId: b.serviceId, slot: '09:00 AM' });
    expect(r.status).toBe(404);
  });

  it('rejects a booking in the past (400)', async () => {
    const { providerId, serviceId } = await provisionBookableProvider();
    const patient = await registerPatient();
    const r = await createBooking(patient.token, { providerId, serviceId, date: '2020-01-01', slot: '09:00 AM' });
    expect(r.status).toBe(400);
  });
});
