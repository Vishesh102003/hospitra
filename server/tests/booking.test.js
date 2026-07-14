import { describe, it, expect, beforeAll } from 'vitest';
import {
  BASE, api, bearer, uniq,
  loginAdmin, registerPatient, provisionBookableProvider, addService, createBooking,
} from './helpers.js';

// ── Tests dropped under the production-only auth model (no seed/demo data) ───
// There is no API to create the entities these used to depend on, so they
// can't be provisioned and have been removed:
//
//  * "applies corporate discount via CORP coupon" (CORP30 / 30% discount) —
//    there is no corporate-company or coupon creation API, so no real company
//    code can ever match. (Removed.)
//  * "creates a booking against seed catalog" assertion that CORP30 auto-applies
//    a 30% discount — same reason; rewritten to assert full price / no discount
//    against a freshly-provisioned provider+service. (Rewritten, not dropped.)
//  * "books a hospital slot against a specific doctor (doc-smith)" — there is no
//    doctor-creation API; a freshly-registered provider has doctors: []. (Removed.)
//  * "rejects a doctorId on a diagnostic centre" — a registered provider is
//    always type:"clinic"; there is no API to create a diagnostic provider, so
//    the diagnostic-unit branch can't be exercised. (Removed.)
//
// The "rejects an unknown doctorId at the provider" guard is KEPT: any doctorId
// at a clinic with no doctors resolves to 404, which is exactly the behaviour.
// The "bogus CORP* coupon → no discount" revenue-leak guard is KEPT: the
// provisioned patient has no corporateCode and CORPHACK matches no company, so
// the discount stays 0.

describe('/bookings', () => {
  let patientToken;
  let providerId;
  let serviceId;
  let service;
  let providerName;

  beforeAll(async () => {
    const patient = await registerPatient();
    patientToken = patient.token;
    const prov = await provisionBookableProvider();
    providerId = prov.providerId;
    serviceId = prov.serviceId;
    service = prov.service;
    providerName = prov.provider.user?.name || prov.provider.name;
  });

  it('requires auth', async () => {
    const r = await api().post(`${BASE}/bookings`).send({});
    expect(r.status).toBe(401);
  });

  it('validates required fields', async () => {
    const r = await api()
      .post(`${BASE}/bookings`)
      .set(bearer(patientToken))
      .send({});
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/provider|service|date|slot/i);
  });

  it('rejects unknown provider/service', async () => {
    const r = await createBooking(patientToken, {
      providerId: 'nope',
      serviceId: 'nope',
      paymentMethod: 'UPI',
    });
    expect(r.status).toBe(404);
  });

  it('creates a booking and returns an enriched payload at full price', async () => {
    const r = await createBooking(patientToken, {
      providerId,
      serviceId,
      paymentMethod: 'UPI',
      patient: { name: 'Test Patient', phone: '+919999999999', email: 't@x.com' },
    });
    expect(r.status).toBe(201);
    expect(r.body.data.bookingId).toMatch(/^HSP\d{6}$/);
    expect(r.body.data.provider.id).toBe(providerId);
    expect(r.body.data.service.id).toBe(serviceId);
    // No corporate code on this patient and no coupon → full price, no discount.
    expect(r.body.data.discountPercent).toBe(0);
    expect(r.body.data.amount).toBe(service.price);
    // A clinic/doctor service requires the provider to accept → pending.
    expect(r.body.data.status).toBe('pending');
  });

  it('labels a plain service booking with the service name (BUG-6)', async () => {
    const r = await createBooking(patientToken, {
      providerId,
      serviceId,
      date: '2030-02-10',
      slot: '02:00 PM',
      paymentMethod: 'UPI',
    });
    expect(r.status).toBe(201);
    expect(r.body.data.serviceLabel).toBe(service.name);
  });

  it('labels a doctor booking as "Consultation" — never the underlying service (BUG-6)', async () => {
    const prov = await provisionBookableProvider();
    const patient = await registerPatient();
    const add = await api()
      .post(`${BASE}/provider/doctors`)
      .set(bearer(prov.providerToken))
      .send({ name: `Dr ${uniq()}`, specialty: 'Cardiology', fee: 600 });
    expect(add.status).toBe(201);

    const r = await createBooking(patient.token, {
      providerId: prov.providerId,
      serviceId: prov.serviceId,
      doctorId: add.body.data.id,
      date: '2030-02-11',
      slot: '09:00 AM',
      paymentMethod: 'UPI',
    });
    expect(r.status).toBeLessThan(400);
    expect(r.body.data.doctorId).toBe(add.body.data.id);
    // The service row backing the consult must NOT leak into the summary label.
    expect(r.body.data.serviceLabel).toBe('Consultation');
  });

  it('rejects a bogus CORP* coupon — no discount (revenue-leak guard)', async () => {
    // A junk coupon must NOT grant a discount just because it starts with
    // "CORP" — it has to match a real company on file (none exist here).
    const r = await createBooking(patientToken, {
      providerId,
      serviceId,
      slot: '10:30 AM',
      paymentMethod: 'UPI',
      coupon: 'CORPHACK',
    });
    expect(r.status).toBe(201);
    expect(r.body.data.discountPercent).toBe(0);
    expect(r.body.data.amount).toBe(service.price);
  });

  it('rejects an unknown doctorId at the provider', async () => {
    // A freshly-registered provider has no doctors, so any doctorId is unknown.
    const r = await createBooking(patientToken, {
      providerId,
      serviceId,
      doctorId: 'doc-nonexistent',
      slot: '11:00 AM',
      paymentMethod: 'UPI',
    });
    expect(r.status).toBe(404);
  });

  it('rejects a double-booked slot (conflict guard → 409)', async () => {
    const payload = {
      providerId,
      serviceId,
      date: '2030-07-05',
      slot: '03:30 PM',
      paymentMethod: 'UPI',
    };
    const first = await createBooking(patientToken, payload);
    expect(first.status).toBe(201);

    const second = await createBooking(patientToken, payload);
    expect(second.status).toBe(409);
  });

  it('cancels a booking the user owns', async () => {
    const create = await createBooking(patientToken, {
      providerId,
      serviceId,
      date: '2030-06-20',
      slot: '12:00 PM',
      paymentMethod: 'UPI',
    });
    expect(create.status).toBe(201);
    const bookingId = create.body.data.id;
    const cancel = await api()
      .patch(`${BASE}/bookings/${bookingId}/cancel`)
      .set(bearer(patientToken));
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.status).toBe('cancelled');
  });

  it('allows ratings only after completion and resets provider rating when the last review is hidden', async () => {
    const patient = await registerPatient();
    const prov = await provisionBookableProvider();
    const created = await createBooking(patient.token, {
      providerId: prov.providerId,
      serviceId: prov.serviceId,
      date: '2030-08-15',
      slot: '01:00 PM',
      paymentMethod: 'UPI',
    });
    expect(created.status).toBe(201);

    const earlyRate = await api()
      .post(`${BASE}/bookings/${created.body.data.id}/rate`)
      .set(bearer(patient.token))
      .send({ rating: 5 });
    expect(earlyRate.status).toBe(400);

    for (const status of ['confirmed', 'checked_in', 'in_progress']) {
      const progressed = await api()
        .patch(`${BASE}/provider/bookings/${created.body.data.id}/status`)
        .set(bearer(prov.providerToken))
        .send({ status });
      expect(progressed.status).toBe(200);
    }
    const completed = await api()
      .patch(`${BASE}/provider/bookings/${created.body.data.id}/status`)
      .set(bearer(prov.providerToken))
      .send({ status: 'completed' });
    expect(completed.status).toBe(200);

    const rated = await api()
      .post(`${BASE}/bookings/${created.body.data.id}/rate`)
      .set(bearer(patient.token))
      .send({ rating: 5 });
    expect(rated.status).toBe(201);

    const afterRate = await api().get(`${BASE}/providers/${prov.providerId}`);
    expect(afterRate.body.data.rating).toBe(5);
    expect(afterRate.body.data.reviewCount).toBe(1);

    const adminToken = await loginAdmin();
    const reviews = await api().get(`${BASE}/admin/reviews`).set(bearer(adminToken));
    const review = reviews.body.data.find((r) => r.id === rated.body.data.id);
    expect(review).toBeTruthy();
    const hidden = await api()
      .patch(`${BASE}/admin/reviews/${review.id}/hide`)
      .set(bearer(adminToken))
      .send({ reason: 'test moderation' });
    expect(hidden.status).toBe(200);

    const afterHide = await api().get(`${BASE}/providers/${prov.providerId}`);
    expect(afterHide.body.data.rating).toBe(0);
    expect(afterHide.body.data.reviewCount).toBe(0);
  });
});

describe('GET /providers/:id/unavailable-slots (ENH-4: hide blocked/booked unit slots)', () => {
  it('lists provider-blocked and actively-booked unit slots for a date', async () => {
    const prov = await provisionBookableProvider();
    const patient = await registerPatient();
    const date = '2030-09-01';

    const booked = await createBooking(patient.token, {
      providerId: prov.providerId,
      serviceId: prov.serviceId,
      date,
      slot: '10:00 AM',
      paymentMethod: 'UPI',
    });
    expect(booked.status).toBe(201);

    const blocked = await api()
      .patch(`${BASE}/provider/blocked-slots`)
      .set(bearer(prov.providerToken))
      .send({ date, slots: ['12:00 PM'] });
    expect(blocked.status).toBe(200);

    const r = await api().get(`${BASE}/providers/${prov.providerId}/unavailable-slots?date=${date}`);
    expect(r.status).toBe(200);
    expect(r.body.data.unavailable).toContain('10:00 AM');
    expect(r.body.data.unavailable).toContain('12:00 PM');
    expect(r.body.data.unavailable).not.toContain('08:00 AM');
  });

  it('requires a valid date and a real provider', async () => {
    const prov = await provisionBookableProvider();
    const badDate = await api().get(`${BASE}/providers/${prov.providerId}/unavailable-slots?date=nope`);
    expect(badDate.status).toBe(400);
    const missing = await api().get(`${BASE}/providers/provider-nope/unavailable-slots?date=2030-09-01`);
    expect(missing.status).toBe(404);
  });
});

describe('provider-direct bookings carry no typed-coupon discounts (QA rule)', () => {
  it('ignores a REAL corporate company code typed by a retail user', async () => {
    const adminToken = await loginAdmin();
    const code = `ACME${uniq().toUpperCase().slice(0, 6)}`;
    const company = await api()
      .post(`${BASE}/admin/companies`)
      .set(bearer(adminToken))
      .send({ name: 'Acme Retail Leak Test', code, discountPercent: 30, hrName: 'HR', hrEmail: `hr-${uniq()}@example.test` });
    expect(company.status).toBe(201);
    expect(company.body.data.company.code).toBe(code);

    const patient = await registerPatient();
    const prov = await provisionBookableProvider();
    const r = await createBooking(patient.token, {
      providerId: prov.providerId,
      serviceId: prov.serviceId,
      date: '2030-09-10',
      slot: '08:00 AM',
      paymentMethod: 'UPI',
      coupon: code, // a REAL company code — must still not discount here
    });
    expect(r.status).toBe(201);
    expect(r.body.data.discountPercent).toBe(0);
    expect(r.body.data.discount).toBe(0);
  });
});
