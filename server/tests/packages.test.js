import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../index.js';
import { notifications } from '../state/index.js';
import { BASE, bearer, loginAdmin, provisionBookableProvider, registerPatient, registerProvider, createBooking, uniq, uniquePhone } from './helpers.js';

// Provision a real corporate employee (patient stamped with companyId) via the
// full flow: admin creates company → HR logs in → HR adds employee to roster →
// employee registers with the code.
async function provisionCorporateEmployee(adminToken, discountPercent = 30) {
  const code = `CORP${uniq().replace(/[^a-z0-9]/gi, '').toUpperCase()}`.slice(0, 16);
  const hrEmail = `hr-${uniq()}@example.test`;
  const comp = await request(app).post(`${BASE}/admin/companies`).set(bearer(adminToken))
    .send({ name: 'Acme', code, discountPercent, hrName: 'HR', hrEmail });
  const hrLogin = await request(app).post(`${BASE}/auth/login`).send({ email: hrEmail, password: comp.body.data.temporaryPassword });
  const empEmail = `emp-${uniq()}@example.test`;
  await request(app).post(`${BASE}/corporate/employees`).set(bearer(hrLogin.body.data.token)).send({ name: 'Emp One', email: empEmail });
  const reg = await request(app).post(`${BASE}/auth/register`).send({ name: 'Emp One', email: empEmail, phone: uniquePhone(), password: 'EmpPass123', corporateCode: code });
  return {
    code,
    discountPercent,
    empToken: reg.body.data.token,
    employeeEmail: empEmail,
    hrId: comp.body.data.hr.id,
    hrToken: hrLogin.body.data.token,
    companyId: comp.body.data.company.id,
  };
}

describe('packages + corporate restriction', () => {
  it('provider bundles its own services; a patient books the package at the bundle price', async () => {
    const { providerToken, providerId, serviceId } = await provisionBookableProvider();
    const pkg = await request(app).post(`${BASE}/provider/packages`).set(bearer(providerToken))
      .send({ name: 'Wellness Bundle', serviceIds: [serviceId], price: 1499 });
    expect(pkg.status).toBe(201);
    expect(pkg.body.data.serviceIds).toContain(serviceId);

    const patient = await registerPatient();
    const booking = await createBooking(patient.token, { providerId, packageId: pkg.body.data.id });
    expect(booking.status).toBe(201);
    expect(booking.body.data.packageId).toBe(pkg.body.data.id);
    expect(booking.body.data.amount).toBe(1499);
  });

  it("rejects a package referencing another provider's service (400)", async () => {
    const a = await provisionBookableProvider();
    const b = await provisionBookableProvider();
    const r = await request(app).post(`${BASE}/provider/packages`).set(bearer(a.providerToken))
      .send({ name: 'Sneaky', serviceIds: [b.serviceId], price: 100 });
    expect(r.status).toBe(400);
  });

  it('admin universal catalog + corporate employee restricted to universal-eligible packages', async () => {
    const adminToken = await loginAdmin();
    const up = await request(app).post(`${BASE}/admin/universal-packages`).set(bearer(adminToken))
      .send({ name: 'Annual Checkup', indicativePrice: 2000 });
    expect(up.status).toBe(201);
    const universalId = up.body.data.id;

    const { providerToken, providerId, serviceId } = await provisionBookableProvider();
    const eligible = await request(app).post(`${BASE}/provider/packages`).set(bearer(providerToken))
      .send({ name: 'Annual Checkup (Acme)', serviceIds: [serviceId], price: 2000, universalPackageId: universalId });
    const plain = await request(app).post(`${BASE}/provider/packages`).set(bearer(providerToken))
      .send({ name: 'Basic Bundle', serviceIds: [serviceId], price: 800 });
    expect(eligible.body.data.universalPackageId).toBe(universalId);
    expect(plain.body.data.universalPackageId).toBe(null);

    const { empToken } = await provisionCorporateEmployee(adminToken, 30);

    // corporate employee CANNOT book an individual service…
    const svc = await createBooking(empToken, { providerId, serviceId });
    expect(svc.status).toBe(403);
    // …nor a non-universal package…
    const np = await createBooking(empToken, { providerId, packageId: plain.body.data.id });
    expect(np.status).toBe(403);
    // …but CAN book the universal-eligible package, with the company discount.
    const booked = await createBooking(empToken, { providerId, packageId: eligible.body.data.id });
    expect(booked.status).toBe(201);
    expect(booked.body.data.discountPercent).toBe(30);
    expect(booked.body.data.amount).toBe(2000 - Math.round(2000 * 0.3));
  });

  it('public universal package provider lookup returns verified partners only', async () => {
    const adminToken = await loginAdmin();
    const up = await request(app).post(`${BASE}/admin/universal-packages`).set(bearer(adminToken))
      .send({ name: 'Verified Partner Checkup', indicativePrice: 1800 });
    expect(up.status).toBe(201);

    const verified = await provisionBookableProvider();
    const pending = await registerProvider({ name: 'Pending Universal Partner' });

    const mapped = await request(app)
      .patch(`${BASE}/admin/universal-packages/${up.body.data.id}/providers`)
      .set(bearer(adminToken))
      .send({ providerIds: [verified.providerId, pending.providerId] });
    expect(mapped.status).toBe(200);

    const publicProviders = await request(app).get(`${BASE}/universal-packages/${up.body.data.id}/providers`);
    expect(publicProviders.status).toBe(200);
    expect(publicProviders.body.data.some((p) => p.id === verified.providerId)).toBe(true);
    expect(publicProviders.body.data.some((p) => p.id === pending.providerId)).toBe(false);
    expect(publicProviders.body.data.every((p) => p.phone === undefined)).toBe(true);
  });

  it('validates a coupon against a universal package before booking (preview)', async () => {
    const adminToken = await loginAdmin();
    const up = await request(app).post(`${BASE}/admin/universal-packages`).set(bearer(adminToken))
      .send({ name: 'Coupon Preview Pack', indicativePrice: 1000 });
    const patient = await registerPatient();

    const good = await request(app).post(`${BASE}/universal-packages/${up.body.data.id}/validate-coupon`)
      .set(bearer(patient.token)).send({ coupon: 'HOSPITRA10' });
    expect(good.status).toBe(200);
    expect(good.body.data).toMatchObject({ valid: true, discountPercent: 10, discount: 100, finalAmount: 900 });

    const bad = await request(app).post(`${BASE}/universal-packages/${up.body.data.id}/validate-coupon`)
      .set(bearer(patient.token)).send({ coupon: 'NOTREAL99' });
    expect(bad.status).toBe(200);
    expect(bad.body.data.valid).toBe(false);
    expect(bad.body.data.discountPercent).toBe(0);

    // A real corporate code previews the company's negotiated rate + name.
    const { code, empToken } = await provisionCorporateEmployee(adminToken, 25);
    const retailAttempt = await request(app).post(`${BASE}/universal-packages/${up.body.data.id}/validate-coupon`)
      .set(bearer(patient.token)).send({ coupon: code });
    expect(retailAttempt.body.data.valid).toBe(false);
    const corp = await request(app).post(`${BASE}/universal-packages/${up.body.data.id}/validate-coupon`)
      .set(bearer(empToken)).send({ coupon: code });
    expect(corp.body.data).toMatchObject({ valid: true, discountPercent: 25, companyName: 'Acme' });

    // Anonymous callers can't probe corporate codes.
    const anon = await request(app).post(`${BASE}/universal-packages/${up.body.data.id}/validate-coupon`).send({ coupon: code });
    expect(anon.status).toBe(401);
  });

  it('filters the public universal catalog by city; unrestricted packages appear everywhere', async () => {
    const adminToken = await loginAdmin();
    const scoped = await request(app).post(`${BASE}/admin/universal-packages`).set(bearer(adminToken))
      .send({ name: `Hyd Only ${uniq()}`, indicativePrice: 500, cities: ['Hyderabad'] });
    const everywhere = await request(app).post(`${BASE}/admin/universal-packages`).set(bearer(adminToken))
      .send({ name: `All Cities ${uniq()}`, indicativePrice: 500 });

    const blr = await request(app).get(`${BASE}/universal-packages?city=Bengaluru`);
    expect(blr.body.data.some((p) => p.id === scoped.body.data.id)).toBe(false);
    expect(blr.body.data.some((p) => p.id === everywhere.body.data.id)).toBe(true);

    const hyd = await request(app).get(`${BASE}/universal-packages?city=hyderabad`);
    expect(hyd.body.data.some((p) => p.id === scoped.body.data.id)).toBe(true);
  });

  it('counts only live providers on universal package discovery cards', async () => {
    const adminToken = await loginAdmin();
    const up = await request(app).post(`${BASE}/admin/universal-packages`).set(bearer(adminToken))
      .send({ name: `Live count ${uniq()}`, indicativePrice: 500 });
    const provider = await provisionBookableProvider();
    await request(app).patch(`${BASE}/admin/universal-packages/${up.body.data.id}/providers`)
      .set(bearer(adminToken)).send({ providerIds: [provider.providerId] });

    const before = await request(app).get(`${BASE}/universal-packages`);
    expect(before.body.data.find((item) => item.id === up.body.data.id).providerCount).toBe(1);

    await request(app).delete(`${BASE}/admin/providers/${provider.providerId}`).set(bearer(adminToken));
    const after = await request(app).get(`${BASE}/universal-packages`);
    expect(after.body.data.find((item) => item.id === up.body.data.id).providerCount).toBe(0);
  });

  it('universal package booking notifies super admin, and corporate HR when a coupon was used', async () => {
    const adminToken = await loginAdmin();
    const up = await request(app).post(`${BASE}/admin/universal-packages`).set(bearer(adminToken))
      .send({ name: 'Notify Pack', indicativePrice: 2000 });
    const { providerId } = await provisionBookableProvider();
    await request(app).patch(`${BASE}/admin/universal-packages/${up.body.data.id}/providers`)
      .set(bearer(adminToken)).send({ providerIds: [providerId] });

    const { code, empToken, hrId } = await provisionCorporateEmployee(adminToken, 20);
    const booked = await request(app).post(`${BASE}/universal-packages/${up.body.data.id}/book`)
      .set(bearer(empToken))
      .send({ providerId, date: '2030-01-15', slot: '10:00 AM', coupon: code });
    expect(booked.status).toBe(201);
    expect(booked.body.data.discountPercent).toBe(20);

    const bookingId = booked.body.data.bookingId;
    expect(bookingId).toMatch(/^HPKG/);
    const adminNotified = notifications.some((n) => n.title === 'New package booking' && n.message.includes(bookingId));
    expect(adminNotified).toBe(true);
    const hrNotified = notifications.some((n) => n.userId === hrId && n.title === 'Employee package booking' && n.message.includes(bookingId));
    expect(hrNotified).toBe(true);
  });

  it('returns nearby mapped providers with distanceKm when the caller shares coordinates', async () => {
    const adminToken = await loginAdmin();
    const up = await request(app).post(`${BASE}/admin/universal-packages`).set(bearer(adminToken))
      .send({ name: 'Nearby Pack', indicativePrice: 900 });
    const { providerId } = await provisionBookableProvider();
    // Give the provider real coordinates (admins can patch providers).
    const { providers } = await import('../state/index.js');
    const p = providers.find((x) => x.id === providerId);
    p.lat = 12.97; p.lng = 77.59; // Bengaluru
    await request(app).patch(`${BASE}/admin/universal-packages/${up.body.data.id}/providers`)
      .set(bearer(adminToken)).send({ providerIds: [providerId] });

    const near = await request(app).get(`${BASE}/universal-packages/${up.body.data.id}/providers?lat=12.93&lng=77.62`);
    expect(near.status).toBe(200);
    const match = near.body.data.find((x) => x.id === providerId);
    expect(match.distanceKm).toBeGreaterThan(0);
    expect(match.distanceKm).toBeLessThan(15);

    // Without coordinates the list still works, just without a computed distance
    // (providers are created with distanceKm: null).
    const plain = await request(app).get(`${BASE}/universal-packages/${up.body.data.id}/providers`);
    expect(plain.body.data.find((x) => x.id === providerId).distanceKm ?? null).toBeNull();
  });

  it('derives package slots from live provider availability and excludes blocked providers', async () => {
    const adminToken = await loginAdmin();
    const up = await request(app).post(`${BASE}/admin/universal-packages`).set(bearer(adminToken))
      .send({ name: `Live slots ${uniq()}`, indicativePrice: 900 });
    const first = await provisionBookableProvider();
    const second = await provisionBookableProvider();
    await request(app).patch(`${BASE}/admin/universal-packages/${up.body.data.id}/providers`)
      .set(bearer(adminToken)).send({ providerIds: [first.providerId, second.providerId] });

    const date = '2031-03-18';
    const initial = await request(app).get(`${BASE}/universal-packages/${up.body.data.id}/slots?date=${date}`);
    expect(initial.status).toBe(200);
    expect(initial.body.data.length).toBeGreaterThan(0);
    const slot = initial.body.data[0];
    const { providers } = await import('../state/index.js');
    const firstProvider = providers.find((p) => p.id === first.providerId);
    const secondProvider = providers.find((p) => p.id === second.providerId);
    firstProvider.blockedSlots = [...(firstProvider.blockedSlots || []), { date, slot }];

    const oneAvailable = await request(app).get(`${BASE}/universal-packages/${up.body.data.id}/providers`)
      .query({ date, slot });
    expect(oneAvailable.body.data.map((p) => p.id)).not.toContain(first.providerId);
    expect(oneAvailable.body.data.map((p) => p.id)).toContain(second.providerId);

    secondProvider.blockedSlots = [...(secondProvider.blockedSlots || []), { date, slot }];
    const noneAvailable = await request(app).get(`${BASE}/universal-packages/${up.body.data.id}/slots`).query({ date });
    expect(noneAvailable.body.data).not.toContain(slot);
  });

  it('enforces package and provider city scope again at booking time', async () => {
    const adminToken = await loginAdmin();
    const up = await request(app).post(`${BASE}/admin/universal-packages`).set(bearer(adminToken))
      .send({ name: `Hyderabad package ${uniq()}`, indicativePrice: 1100, cities: ['Hyderabad'] });
    const provider = await provisionBookableProvider();
    const { providers } = await import('../state/index.js');
    providers.find((p) => p.id === provider.providerId).location = 'Bengaluru';
    await request(app).patch(`${BASE}/admin/universal-packages/${up.body.data.id}/providers`)
      .set(bearer(adminToken)).send({ providerIds: [provider.providerId] });
    const patient = await registerPatient();

    const wrongPackageCity = await request(app).post(`${BASE}/universal-packages/${up.body.data.id}/book`)
      .set(bearer(patient.token)).send({ providerId: provider.providerId, date: '2031-04-01', slot: '10:00 AM', city: 'Bengaluru' });
    expect(wrongPackageCity.status).toBe(400);
    expect(wrongPackageCity.body.message).toMatch(/package.*selected city/i);

    const wrongProviderCity = await request(app).post(`${BASE}/universal-packages/${up.body.data.id}/book`)
      .set(bearer(patient.token)).send({ providerId: provider.providerId, date: '2031-04-01', slot: '10:00 AM', city: 'Hyderabad' });
    expect(wrongProviderCity.status).toBe(400);
    expect(wrongProviderCity.body.message).toMatch(/provider.*selected city/i);
  });

  it('keeps report files private and exposes only authenticated report handles', async () => {
    const provider = await provisionBookableProvider();
    const patient = await registerPatient();
    const unrelated = await registerPatient();
    const booking = await createBooking(patient.token, {
      providerId: provider.providerId, serviceId: provider.serviceId,
      date: '2031-05-01', slot: '09:00 AM',
    });
    const upload = await request(app).post(`${BASE}/provider/report-upload`)
      .set(bearer(provider.providerToken))
      .attach('file', Buffer.from('%PDF-1.4 private test report'), { filename: 'report.pdf', contentType: 'application/pdf' });
    expect(upload.status).toBe(201);
    const created = await request(app).post(`${BASE}/provider/reports`).set(bearer(provider.providerToken))
      .send({ bookingId: booking.body.data.bookingId, title: 'Private lab report', reportType: 'Lab Report', storageKey: upload.body.data.storageKey });
    expect(created.status).toBe(201);
    expect(created.body.data.storageKey).toBeUndefined();
    expect(created.body.data.fileUrl).toBe(`${BASE}/reports/${created.body.data.id}/file`);

    const anonymous = await request(app).get(`${BASE}/reports/${created.body.data.id}/file`);
    expect(anonymous.status).toBe(401);
    const denied = await request(app).get(`${BASE}/reports/${created.body.data.id}/file`).set(bearer(unrelated.token));
    expect(denied.status).toBe(404);
    const owner = await request(app).get(`${BASE}/reports/${created.body.data.id}/file`).set(bearer(patient.token));
    expect(owner.status).toBe(200);
    expect(owner.headers['cache-control']).toBe('private, no-store');
    const fulfiller = await request(app).get(`${BASE}/reports/${created.body.data.id}/file`).set(bearer(provider.providerToken));
    expect(fulfiller.status).toBe(200);

    const dashboard = await request(app).get(`${BASE}/user/dashboard`).set(bearer(patient.token));
    const visible = dashboard.body.data.reports.find((r) => r.id === created.body.data.id);
    expect(visible.storageKey).toBeUndefined();
    await request(app).delete(`${BASE}/provider/reports/${created.body.data.id}`).set(bearer(provider.providerToken));
  });

  it('gives corporate HR aggregate report analytics, never employee report records', async () => {
    const adminToken = await loginAdmin();
    const up = await request(app).post(`${BASE}/admin/universal-packages`).set(bearer(adminToken))
      .send({ name: `Aggregate reports ${uniq()}`, indicativePrice: 1000 });
    const provider = await provisionBookableProvider();
    await request(app).patch(`${BASE}/admin/universal-packages/${up.body.data.id}/providers`)
      .set(bearer(adminToken)).send({ providerIds: [provider.providerId] });
    const employee = await provisionCorporateEmployee(adminToken, 15);
    const booked = await request(app).post(`${BASE}/universal-packages/${up.body.data.id}/book`)
      .set(bearer(employee.empToken))
      .send({ providerId: provider.providerId, date: '2031-06-01', slot: '10:00 AM', coupon: employee.code });
    const upload = await request(app).post(`${BASE}/provider/report-upload`).set(bearer(provider.providerToken))
      .attach('file', Buffer.from('%PDF-1.4 aggregate report'), { filename: 'aggregate.pdf', contentType: 'application/pdf' });
    const report = await request(app).post(`${BASE}/provider/reports`).set(bearer(provider.providerToken))
      .send({ bookingId: booked.body.data.bookingId, title: 'Sensitive employee result', reportType: 'Diagnostics', storageKey: upload.body.data.storageKey });
    expect(report.status).toBe(201);

    const corporate = await request(app).get(`${BASE}/corporate/dashboard`).set(bearer(employee.hrToken));
    expect(corporate.status).toBe(200);
    expect(corporate.body.data.reports).toBeUndefined();
    expect(corporate.body.data.analytics.reportsGenerated).toBeGreaterThanOrEqual(1);
    expect(corporate.body.data.analytics.reportTypes.Diagnostics).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(corporate.body.data)).not.toContain('Sensitive employee result');
    const corporateBooking = corporate.body.data.bookings.find((item) => item.bookingId === booked.body.data.bookingId);
    expect(corporateBooking).toBeTruthy();
    expect(corporateBooking.patient).toBeUndefined();
    expect(corporateBooking.userId).toBeUndefined();
    expect(corporateBooking.familyMemberId).toBeUndefined();
    expect(corporateBooking.provider).toEqual({ id: provider.providerId, name: expect.any(String) });
    await request(app).delete(`${BASE}/provider/reports/${report.body.data.id}`).set(bearer(provider.providerToken));
  });

  it('admin-only report tracking endpoint lists reports with booking context', async () => {
    const adminToken = await loginAdmin();
    const list = await request(app).get(`${BASE}/admin/reports`).set(bearer(adminToken));
    expect(list.status).toBe(200);
    expect(Array.isArray(list.body.data)).toBe(true);

    const patient = await registerPatient();
    const denied = await request(app).get(`${BASE}/admin/reports`).set(bearer(patient.token));
    expect(denied.status).toBe(403);
  });

  it('requires a provider report before completing a universal package that includes reports', async () => {
    const adminToken = await loginAdmin();
    const up = await request(app).post(`${BASE}/admin/universal-packages`).set(bearer(adminToken))
      .send({ name: `Report-required ${uniq()}`, indicativePrice: 1200, reportsIncluded: true });
    const provider = await provisionBookableProvider();
    await request(app).patch(`${BASE}/admin/universal-packages/${up.body.data.id}/providers`)
      .set(bearer(adminToken)).send({ providerIds: [provider.providerId] });
    const patient = await registerPatient();
    const booked = await request(app).post(`${BASE}/universal-packages/${up.body.data.id}/book`)
      .set(bearer(patient.token))
      .send({ providerId: provider.providerId, date: '2032-02-10', slot: '10:00 AM' });
    expect(booked.status).toBe(201);
    expect(booked.body.data.reportsRequired).toBe(true);

    for (const status of ['confirmed', 'checked_in', 'in_progress']) {
      const progressed = await request(app)
        .patch(`${BASE}/provider/bookings/${booked.body.data.id}/status`)
        .set(bearer(provider.providerToken))
        .send({ status });
      expect(progressed.status).toBe(200);
    }

    // A document supplied by the patient is useful context, but it is not the
    // provider-issued result promised by this package and must not unlock
    // completion.
    const patientUpload = await request(app).post(`${BASE}/user/upload`)
      .set(bearer(patient.token))
      .attach('file', Buffer.from('%PDF-1.4 patient document'), { filename: 'patient.pdf', contentType: 'application/pdf' });
    expect(patientUpload.status).toBe(201);
    const patientDocument = await request(app).post(`${BASE}/user/reports`)
      .set(bearer(patient.token))
      .send({ bookingId: booked.body.data.bookingId, title: 'Patient document', reportType: 'Others', storageKey: patientUpload.body.data.storageKey });
    expect(patientDocument.status).toBe(201);

    const blocked = await request(app)
      .patch(`${BASE}/provider/bookings/${booked.body.data.id}/status`)
      .set(bearer(provider.providerToken))
      .send({ status: 'completed' });
    expect(blocked.status).toBe(409);
    expect(blocked.body.message).toMatch(/upload at least one patient report/i);

    const upload = await request(app).post(`${BASE}/provider/report-upload`)
      .set(bearer(provider.providerToken))
      .attach('file', Buffer.from('%PDF-1.4 completion report'), { filename: 'completion.pdf', contentType: 'application/pdf' });
    expect(upload.status).toBe(201);
    const report = await request(app).post(`${BASE}/provider/reports`)
      .set(bearer(provider.providerToken))
      .send({ bookingId: booked.body.data.bookingId, title: 'Completion report', reportType: 'Lab Reports', storageKey: upload.body.data.storageKey });
    expect(report.status).toBe(201);

    const completed = await request(app)
      .patch(`${BASE}/provider/bookings/${booked.body.data.id}/status`)
      .set(bearer(provider.providerToken))
      .send({ status: 'completed' });
    expect(completed.status).toBe(200);
    expect(completed.body.data.status).toBe('completed');

    await request(app).delete(`${BASE}/provider/reports/${report.body.data.id}`).set(bearer(provider.providerToken));
    await request(app).delete(`${BASE}/user/reports/${patientDocument.body.data.id}`).set(bearer(patient.token));
  });

  it('allows completion without a report when the universal package excludes reports', async () => {
    const adminToken = await loginAdmin();
    const up = await request(app).post(`${BASE}/admin/universal-packages`).set(bearer(adminToken))
      .send({ name: `Report-optional ${uniq()}`, indicativePrice: 800, reportsIncluded: false });
    const provider = await provisionBookableProvider();
    await request(app).patch(`${BASE}/admin/universal-packages/${up.body.data.id}/providers`)
      .set(bearer(adminToken)).send({ providerIds: [provider.providerId] });
    const patient = await registerPatient();
    const booked = await request(app).post(`${BASE}/universal-packages/${up.body.data.id}/book`)
      .set(bearer(patient.token))
      .send({ providerId: provider.providerId, date: '2032-02-11', slot: '10:00 AM' });
    expect(booked.status).toBe(201);
    expect(booked.body.data.reportsRequired).toBe(false);

    for (const status of ['confirmed', 'checked_in', 'in_progress', 'completed']) {
      const progressed = await request(app)
        .patch(`${BASE}/provider/bookings/${booked.body.data.id}/status`)
        .set(bearer(provider.providerToken))
        .send({ status });
      expect(progressed.status).toBe(200);
    }
  });

  it('rechecks package date window when rescheduling an existing package booking', async () => {
    const { providerToken, providerId, serviceId } = await provisionBookableProvider();
    const pkg = await request(app).post(`${BASE}/provider/packages`).set(bearer(providerToken))
      .send({ name: 'Windowed Package', serviceIds: [serviceId], price: 1200, validFrom: '2030-01-01', validTo: '2030-01-31' });
    expect(pkg.status).toBe(201);

    const patient = await registerPatient();
    const booking = await createBooking(patient.token, { providerId, packageId: pkg.body.data.id, date: '2030-01-15', slot: '10:00 AM' });
    expect(booking.status).toBe(201);

    const rescheduled = await request(app)
      .patch(`${BASE}/bookings/${booking.body.data.id}/reschedule`)
      .set(bearer(patient.token))
      .send({ date: '2030-02-01', slot: '11:00 AM' });
    expect(rescheduled.status).toBe(400);
    expect(rescheduled.body.message).toMatch(/bookable up to 2030-01-31/i);
  });
});
