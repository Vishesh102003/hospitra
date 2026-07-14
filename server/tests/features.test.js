// Tests for the PRD-completion features: rejection alternates, family CRUD,
// availability slot management, follow-up scheduling. Provider doc/report/ads
// security. List pagination and doctor-name search guards.
//
// ── PRODUCTION-ONLY AUTH MODEL ──────────────────────────────────────────────
// There is NO seed/demo data and NO demo logins. Every account, provider,
// service and booking below is provisioned through the real public APIs via
// the shared helpers (loginAdmin / registerPatient / registerProvider /
// addService / verifyProvider / provisionBookableProvider / createBooking).
//
// ── TESTS REMOVED in this conversion (and why) ──────────────────────────────
// * "Corporate B2B sales pipeline" (entire describe block) — the whole flow
//   needs a corporate company + corporate account, and there is NO API to
//   create a corporate company, the CORP coupon, or to register the
//   `corporate` role. Nothing to provision against.
// * "B2B pipeline ownership (IDOR regression)" (entire describe block) — it
//   logged in as the seeded corporate@hospitra.com account, which no longer
//   exists, and there is no corporate-account creation API.
//   The "rejection alternates" / "follow-up" / "report ownership" intents are
//   all preserved, rewritten to provision their own provider + service +
//   patient instead of using seeded ids / seeded doctors / corporate accounts.

import { describe, it, expect, beforeAll } from 'vitest';
import {
  BASE, api, bearer,
  loginAdmin, registerPatient, registerProvider,
  addService, verifyProvider, provisionBookableProvider, createBooking,
  uniq,
} from './helpers.js';

describe('Provider rejection → alternates', () => {
  it('attaches nearby alternates when a provider rejects a booking', async () => {
    // Original provider (verified) + an alternate provider that offers the SAME
    // serviceType so it qualifies as a rebook suggestion. Both verified.
    const adminToken = await loginAdmin();
    const original = await provisionBookableProvider();
    const alt = await registerProvider();
    await addService(alt.token);                 // same default serviceType 'consultation'
    await verifyProvider(adminToken, alt.providerId);

    const patient = await registerPatient();
    const book = await createBooking(patient.token, {
      providerId: original.providerId,
      serviceId: original.serviceId,
      date: '2030-07-01',
      slot: '10:00 AM',
      paymentMethod: 'UPI',
    });
    expect(book.status).toBe(201);
    const bookingId = book.body.data.id;

    const reject = await api()
      .patch(`${BASE}/provider/bookings/${bookingId}/status`)
      .set(bearer(original.providerToken))
      .send({ status: 'rejected', rejectionReason: 'Doctor unavailable.' });
    expect(reject.status).toBe(200);
    expect(reject.body.data.status).toBe('rejected');
    expect(reject.body.data.rejectionReason).toBe('Doctor unavailable.');
    expect(Array.isArray(reject.body.data.alternates)).toBe(true);
    // The verified alternate provider should be suggested.
    const altIds = reject.body.data.alternates.map((a) => a.id);
    expect(altIds).toContain(alt.providerId);
    expect(altIds).not.toContain(original.providerId);
    const suggested = reject.body.data.alternates.find((a) => a.id === alt.providerId);
    expect(suggested.name).toBeTruthy();
  });

  it('refuses providers updating bookings that are not theirs (ownership check)', async () => {
    // Two independent storefronts; the booking lives on storefront B.
    const a = await provisionBookableProvider();
    const b = await provisionBookableProvider();
    const patient = await registerPatient();
    const book = await createBooking(patient.token, {
      providerId: b.providerId,
      serviceId: b.serviceId,
      date: '2030-07-05',
      slot: '12:00 PM',
      paymentMethod: 'UPI',
    });
    expect(book.status).toBe(201);
    const bookingId = book.body.data.id;
    // Provider A tries to reject provider B's booking → 403.
    const reject = await api()
      .patch(`${BASE}/provider/bookings/${bookingId}/status`)
      .set(bearer(a.providerToken))
      .send({ status: 'rejected' });
    expect(reject.status).toBe(403);
  });
});

describe('Family CRUD', () => {
  let patientToken, createdId;

  beforeAll(async () => {
    patientToken = (await registerPatient()).token;
  });

  it('adds a family member with a unique HSP-FAM-XXXXXX id', async () => {
    const r = await api()
      .post(`${BASE}/user/family`)
      .set(bearer(patientToken))
      .send({ name: 'Test Spouse', relation: 'Spouse', age: 35, bloodGroup: 'O+', allergies: 'Penicillin' });
    expect(r.status).toBe(201);
    expect(r.body.data.uniqueId).toMatch(/^HSP-FAM-\d{6}$/);
    expect(r.body.data.name).toBe('Test Spouse');
    createdId = r.body.data.id;
  });

  it('validates relation must be one of the allowed values', async () => {
    const r = await api()
      .post(`${BASE}/user/family`)
      .set(bearer(patientToken))
      .send({ name: 'Nope', relation: 'Pet' });
    expect(r.status).toBe(400);
  });

  it('updates an existing family member', async () => {
    const r = await api()
      .patch(`${BASE}/user/family/${createdId}`)
      .set(bearer(patientToken))
      .send({ age: 36, conditions: 'Type 2 diabetes' });
    expect(r.status).toBe(200);
    expect(r.body.data.age).toBe(36);
    expect(r.body.data.conditions).toBe('Type 2 diabetes');
  });

  it('lists all family members for the user', async () => {
    const r = await api()
      .get(`${BASE}/user/family`)
      .set(bearer(patientToken));
    expect(r.status).toBe(200);
    expect(r.body.data.some((m) => m.id === createdId)).toBe(true);
  });

  it('removes a family member', async () => {
    const r = await api()
      .delete(`${BASE}/user/family/${createdId}`)
      .set(bearer(patientToken));
    expect(r.status).toBe(200);
    const after = await api()
      .get(`${BASE}/user/family`)
      .set(bearer(patientToken));
    expect(after.body.data.some((m) => m.id === createdId)).toBe(false);
  });

  it('returns 404 when removing a non-existent member', async () => {
    const r = await api()
      .delete(`${BASE}/user/family/HSP-FAM-NONE`)
      .set(bearer(patientToken));
    expect(r.status).toBe(404);
  });
});

describe('Provider availability slot management', () => {
  let providerToken, providerId, serviceId;

  beforeAll(async () => {
    const p = await provisionBookableProvider();
    providerToken = p.providerToken;
    providerId = p.providerId;
    serviceId = p.serviceId;
  });

  it('rejects a malformed slot string', async () => {
    const r = await api()
      .patch(`${BASE}/provider/availability`)
      .set(bearer(providerToken))
      .send({ slots: ['25:99 XM'] });
    expect(r.status).toBe(400);
  });

  it('updates storefront-wide availability slots', async () => {
    const r = await api()
      .patch(`${BASE}/provider/availability`)
      .set(bearer(providerToken))
      .send({ slots: ['09:00 AM', '11:30 AM', '04:00 PM'] });
    expect(r.status).toBe(200);
    expect(r.body.data.availability).toEqual(['09:00 AM', '11:30 AM', '04:00 PM']);
  });

  it('overrides a single service\'s slots without disturbing storefront defaults', async () => {
    const r = await api()
      .patch(`${BASE}/provider/services/${serviceId}/availability`)
      .set(bearer(providerToken))
      .send({ slots: ['Now'] });
    expect(r.status).toBe(200);
    expect(r.body.data.availability).toEqual(['Now']);
    expect(r.body.data.slotsOverride).toBe(true);
  });

  it('adds a provider service through the dashboard API', async () => {
    const r = await api()
      .post(`${BASE}/provider/services`)
      .set(bearer(providerToken))
      .send({
        name: 'Sports Injury Consultation',
        category: 'Doctor consultation',
        serviceType: 'Doctor Appointments',
        price: 700,
        duration: '25 min',
        preparation: 'Carry previous scans if available.',
      });
    expect(r.status).toBe(201);
    expect(r.body.data.providerId).toBe(providerId);
    expect(r.body.data.name).toBe('Sports Injury Consultation');
  });
});

describe('Provider document/report/ads security', () => {
  let providerToken, providerId;

  beforeAll(async () => {
    const p = await provisionBookableProvider();
    providerToken = p.providerToken;
    providerId = p.providerId;
  });

  it('stores KYC documents behind an authenticated file endpoint', async () => {
    const upload = await api()
      .post(`${BASE}/provider/kyc/documents`)
      .set(bearer(providerToken))
      .field('type', 'registration_cert')
      .attach('file', Buffer.from('%PDF-1.4 fake registration'), { filename: 'registration.pdf', contentType: 'application/pdf' });
    expect(upload.status).toBe(201);
    expect(upload.body.data.url).toMatch(/^\/api\/marketplace\/provider\/kyc\/documents\/.+\/file$/);

    const unauthenticated = await api().get(upload.body.data.url);
    expect(unauthenticated.status).toBe(401);

    const authorised = await api()
      .get(upload.body.data.url)
      .set(bearer(providerToken));
    expect(authorised.status).toBe(200);
    expect(authorised.headers['cache-control']).toBe('no-store');
  });

  it('prevents a provider uploading reports for another storefront booking', async () => {
    // A booking that belongs to a DIFFERENT storefront.
    const other = await provisionBookableProvider();
    const patient = await registerPatient();
    const book = await createBooking(patient.token, {
      providerId: other.providerId,
      serviceId: other.serviceId,
      date: '2030-08-01',
      slot: '12:00 PM',
      paymentMethod: 'UPI',
    });
    expect(book.status).toBe(201);

    const r = await api()
      .post(`${BASE}/provider/reports`)
      .set(bearer(providerToken))
      .send({ bookingId: book.body.data.id, title: 'Follow-up notes', summary: 'Not allowed.', storageKey: 'not-owned.pdf' });
    expect(r.status).toBe(403);
  });

  it('sends a report to the patient on demand and stamps sentAt', async () => {
    const patient = await registerPatient();
    const prov = await provisionBookableProvider();
    const book = await createBooking(patient.token, {
      providerId: prov.providerId,
      serviceId: prov.serviceId,
      date: '2030-08-02',
      slot: '12:00 PM',
      paymentMethod: 'UPI',
    });
    expect(book.status).toBe(201);

    const file = await api()
      .post(`${BASE}/provider/report-upload`)
      .set(bearer(prov.providerToken))
      .attach('file', Buffer.from('%PDF-1.4 lipid report'), { filename: 'lipid.pdf', contentType: 'application/pdf' });
    expect(file.status).toBe(201);
    const uploaded = await api()
      .post(`${BASE}/provider/reports`)
      .set(bearer(prov.providerToken))
      .send({ bookingId: book.body.data.id, title: 'Lipid profile', reportType: 'Lab Reports', storageKey: file.body.data.storageKey });
    expect(uploaded.status).toBe(201);

    const sent = await api()
      .post(`${BASE}/provider/reports/${uploaded.body.data.id}/send`)
      .set(bearer(prov.providerToken));
    expect(sent.status).toBe(200);
    expect(sent.body.data.sentAt).toBeTruthy();

    // Another provider can't send it — 404 so report ids can't be enumerated.
    const other = await provisionBookableProvider();
    const stranger = await api()
      .post(`${BASE}/provider/reports/${uploaded.body.data.id}/send`)
      .set(bearer(other.providerToken));
    expect(stranger.status).toBe(404);
  });

  it('sanitises provider ad CTA URLs to same-site paths', async () => {
    const r = await api()
      .post(`${BASE}/provider/ads`)
      .set(bearer(providerToken))
      .send({
        placementId: 'home-banner',
        headline: 'Cardiology camp',
        ctaUrl: 'javascript:alert(1)',
      });
    expect(r.status).toBe(201);
    expect(r.body.data.ctaUrl).toBe(`/providers/${providerId}`);
  });
});

describe('Follow-up scheduling', () => {
  it('creates a follow-up referencing the original booking', async () => {
    const prov = await provisionBookableProvider();
    const patient = await registerPatient();
    const orig = await createBooking(patient.token, {
      providerId: prov.providerId,
      serviceId: prov.serviceId,
      date: '2030-07-10',
      slot: '08:30 AM',
      paymentMethod: 'UPI',
    });
    expect(orig.status).toBe(201);

    const followUp = await api()
      .post(`${BASE}/bookings/${orig.body.data.id}/follow-up`)
      .set(bearer(patient.token))
      .send({});  // server defaults date + slot
    expect(followUp.status).toBe(201);
    expect(followUp.body.data.followUpOf).toBe(orig.body.data.bookingId);
    expect(followUp.body.data.providerId).toBe(prov.providerId);
    expect(followUp.body.data.serviceId).toBe(prov.serviceId);
  });

  it('refuses follow-up on a booking the user does not own (404, enumeration-safe)', async () => {
    // A provider token can't follow up on a patient's booking. Returns 404
    // (not 403) to match /cancel and avoid leaking that the booking id exists.
    const prov = await provisionBookableProvider();
    const patient = await registerPatient();
    const orig = await createBooking(patient.token, {
      providerId: prov.providerId,
      serviceId: prov.serviceId,
      date: '2030-07-15',
      slot: '12:00 PM',
      paymentMethod: 'UPI',
    });
    expect(orig.status).toBe(201);

    const r = await api()
      .post(`${BASE}/bookings/${orig.body.data.id}/follow-up`)
      .set(bearer(prov.providerToken))
      .send({});
    expect(r.status).toBe(404);
  });
});

describe('List endpoint pagination (F7)', () => {
  beforeAll(async () => {
    // Provision a handful of providers so the list has something to paginate.
    await Promise.all([
      provisionBookableProvider(),
      provisionBookableProvider(),
      provisionBookableProvider(),
      provisionBookableProvider(),
    ]);
  });

  it('returns the full set by default but honours ?limit / ?offset', async () => {
    const all = await api().get(`${BASE}/providers`);
    expect(all.status).toBe(200);
    expect(Array.isArray(all.body.data)).toBe(true);
    const total = all.body.data.length;
    expect(total).toBeGreaterThanOrEqual(4);
    expect(total).toBeLessThanOrEqual(500);   // hard cap — never unbounded

    const one = await api().get(`${BASE}/providers?limit=1`);
    expect(one.body.data).toHaveLength(1);
    expect(one.body.data[0].id).toBe(all.body.data[0].id);

    const offset = await api().get(`${BASE}/providers?limit=2&offset=1`);
    expect(offset.body.data).toHaveLength(Math.min(2, total - 1));
    expect(offset.body.data[0].id).toBe(all.body.data[1].id);
  });

  it('caps an over-large ?limit (cannot request an unbounded payload)', async () => {
    const r = await api().get(`${BASE}/providers?limit=999999`);
    expect(r.status).toBe(200);
    expect(r.body.data.length).toBeLessThanOrEqual(500);
  });
});

describe('Search by doctor name (V2-21)', () => {
  it('returns a doctor profile, not the provider storefront, for a doctor-name keyword', async () => {
    const { providerToken } = await provisionBookableProvider({
      provider: { name: `Precision Clinic ${uniq()}` },
      service: { name: 'Doctor Consultation', category: 'Doctor', specialty: 'Cardiology' },
    });
    const doctorName = `Dr Ava ${uniq()}`;
    const add = await api()
      .post(`${BASE}/provider/doctors`)
      .set(bearer(providerToken))
      .send({ name: doctorName, specialty: 'Cardiology', fee: 750 });
    expect(add.status).toBe(201);

    const r = await api().get(`${BASE}/search?q=${encodeURIComponent(doctorName)}`);
    expect(r.status).toBe(200);
    expect(r.body.data.providers).toEqual([]);
    expect(r.body.data.services).toEqual([]);
    expect(r.body.data.doctors).toHaveLength(1);
    expect(r.body.data.doctors[0].id).toBe(add.body.data.id);
    expect(r.body.data.doctors[0].matchReason).toBe('Doctor name match');
  });

  it('treats a generic doctor keyword as doctor intent when doctor profiles exist', async () => {
    const { providerToken } = await provisionBookableProvider({
      service: { name: 'Doctor Consultation', category: 'Doctor', specialty: 'General Medicine' },
    });
    const add = await api()
      .post(`${BASE}/provider/doctors`)
      .set(bearer(providerToken))
      .send({ name: `Dr Search ${uniq()}`, specialty: 'General Medicine', fee: 500 });
    expect(add.status).toBe(201);

    const r = await api().get(`${BASE}/search?q=doctor`);
    expect(r.status).toBe(200);
    expect(r.body.data.providers).toEqual([]);
    expect(r.body.data.services).toEqual([]);
    expect(r.body.data.doctors.some((item) => item.id === add.body.data.id)).toBe(true);
  });

  it('returns no providers for an unknown doctor name', async () => {
    const r = await api().get(`${BASE}/search?doctor=zzznoone`);
    expect(r.status).toBe(200);
    expect(r.body.data.providers).toEqual([]);
  });

  it('ignores empty ?doctor= (no filtering applied)', async () => {
    const baseline = await api().get(`${BASE}/search`);
    const empty = await api().get(`${BASE}/search?doctor=`);
    expect(empty.body.data.providers.length).toBe(baseline.body.data.providers.length);
  });
});
