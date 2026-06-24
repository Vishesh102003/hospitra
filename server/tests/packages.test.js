import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../index.js';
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
  return { code, discountPercent, empToken: reg.body.data.token };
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
