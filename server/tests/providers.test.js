import { describe, it, expect, beforeAll } from 'vitest';
import {
  BASE, api, bearer, registerPatient, provisionBookableProvider, uniquePhone,
} from './helpers.js';

// V2-11 CRITICAL RULE: a provider's phone is NEVER exposed on public/consumer
// surfaces (detail, list, embedded booking copy). Only the provider's own
// dashboard and admin see it. There is no seed/demo data anymore — we provision
// a real, verified, bookable provider via the public APIs and set a KNOWN phone
// through PATCH /provider/profile so the assertions are meaningful.

let patientToken;
let providerToken;
let providerId;
let serviceId;
const knownPhone = uniquePhone();
const knownName = `City Care Hospital ${Date.now().toString(36)}`;

beforeAll(async () => {
  const patient = await registerPatient();
  patientToken = patient.token;

  const setup = await provisionBookableProvider();
  providerToken = setup.providerToken;
  providerId = setup.providerId;
  serviceId = setup.serviceId;

  // Set a known name + phone on the provider storefront so we can prove the
  // phone is the value stripped on public surfaces and shown on the dashboard,
  // and that the (public) name is the real record.
  const patch = await api()
    .patch(`${BASE}/provider/profile`)
    .set(bearer(providerToken))
    .send({ name: knownName, phone: knownPhone });
  expect(patch.status).toBe(200);
  expect(patch.body.data.name).toBe(knownName);
  expect(patch.body.data.phone).toBe(knownPhone); // owner view DOES include it
});

describe('provider phone hiding (V2-11 CRITICAL RULE)', () => {
  it('does not expose phone on a public provider detail', async () => {
    const r = await api().get(`${BASE}/providers/${providerId}`);
    expect(r.status).toBe(200);
    expect(r.body.data.name).toBe(knownName); // sanity: the real record
    expect(r.body.data.phone).toBeUndefined();
  });

  it('does not expose phone on the public provider list', async () => {
    const r = await api().get(`${BASE}/providers`);
    expect(r.status).toBe(200);
    const list = r.body.data.items || r.body.data;
    // Our provider is in the list, and NO provider leaks a phone.
    expect(list.some((p) => p.id === providerId)).toBe(true);
    expect(list.every((p) => p.phone === undefined)).toBe(true);
  });

  it('does not leak provider phone through a patient booking', async () => {
    const r = await api()
      .post(`${BASE}/bookings`)
      .set(bearer(patientToken))
      .send({
        providerId,
        serviceId,
        date: '2030-09-01',
        slot: '11:00 AM',
        paymentMethod: 'UPI',
      });
    expect(r.status).toBe(201);
    expect(r.body.data.provider).toBeTruthy();
    expect(r.body.data.provider.phone).toBeUndefined();
  });

  it('DOES expose phone to the provider on their own dashboard', async () => {
    const r = await api()
      .get(`${BASE}/provider/dashboard`)
      .set(bearer(providerToken));
    expect(r.status).toBe(200);
    expect(r.body.data.provider.phone).toBe(knownPhone);
  });
});
