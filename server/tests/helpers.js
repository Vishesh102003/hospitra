// Shared test helpers — provision ALL test data through the real public APIs.
// There is no seed/demo data: the only pre-existing account is the env Super
// Admin (ADMIN_EMAIL/ADMIN_PASSWORD, set in setup.js). Everything else
// (patients, providers, services, bookings) is created by calling real
// endpoints, exactly as a real client would.
//
// OTP: the SMS provider (utils/messagebird.js) is an external boundary. Tests
// that exercise the OTP flow mock it with `mockMessagebird()` below — we never
// hit a real provider and there is NO dev-code bypass in the app.

import request from 'supertest';
import app from '../index.js';

export const BASE = '/api/marketplace';
export const api = () => request(app);
export const bearer = (token) => ({ Authorization: `Bearer ${token}` });

// Unique-per-call suffix so parallel test files never collide on email.
let seq = 0;
export function uniq() {
  return `${Date.now().toString(36)}-${(seq++).toString(36)}`;
}
// A plausible 10-digit Indian mobile, unique-ish per call.
export function uniquePhone() {
  const n = 6000000000 + ((Date.now() + seq++ * 7919) % 3999999999);
  return String(n).slice(0, 10);
}

// ── accounts ──────────────────────────────────────────────────────────────
export async function loginAdmin() {
  const r = await api().post(`${BASE}/auth/login`).send({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  if (!r.body?.data?.token) {
    throw new Error(`admin login failed: ${r.status} ${JSON.stringify(r.body)}`);
  }
  return r.body.data.token;
}

export async function registerPatient(overrides = {}) {
  const body = {
    name: 'Test Patient',
    email: `patient-${uniq()}@example.test`,
    phone: uniquePhone(),
    password: 'PatientPass123',
    role: 'patient',
    ...overrides,
  };
  const r = await api().post(`${BASE}/auth/register`).send(body);
  if (!r.body?.data?.token) {
    throw new Error(`registerPatient failed: ${r.status} ${JSON.stringify(r.body)}`);
  }
  return { ...body, token: r.body.data.token, user: r.body.data.user };
}

export async function registerProvider(overrides = {}) {
  const body = {
    name: 'Test Provider',
    email: `provider-${uniq()}@example.test`,
    phone: uniquePhone(),
    password: 'ProviderPass123',
    role: 'provider',
    ...overrides,
  };
  const r = await api().post(`${BASE}/auth/register`).send(body);
  if (!r.body?.data?.token) {
    throw new Error(`registerProvider failed: ${r.status} ${JSON.stringify(r.body)}`);
  }
  return {
    ...body,
    token: r.body.data.token,
    user: r.body.data.user,
    providerId: r.body.data.user.providerId,
  };
}

// ── provider catalog ────────────────────────────────────────────────────────
export async function addService(providerToken, overrides = {}) {
  const body = {
    name: 'General Consultation',
    category: 'Doctor',
    serviceType: 'consultation',
    specialty: 'General Medicine',
    price: 500,
    duration: '30 min',
    ...overrides,
  };
  const r = await api()
    .post(`${BASE}/provider/services`)
    .set(bearer(providerToken))
    .send(body);
  if (!r.body?.data?.id) {
    throw new Error(`addService failed: ${r.status} ${JSON.stringify(r.body)}`);
  }
  return r.body.data;
}

export async function verifyProvider(adminToken, providerId) {
  const r = await api()
    .patch(`${BASE}/admin/providers/${providerId}/status`)
    .set(bearer(adminToken))
    .send({ status: 'verified' });
  if (r.status !== 200) {
    throw new Error(`verifyProvider failed: ${r.status} ${JSON.stringify(r.body)}`);
  }
  return r.body.data;
}

// One call → a VERIFIED provider with one bookable service.
// Returns { adminToken, providerToken, providerId, serviceId, service }.
export async function provisionBookableProvider(opts = {}) {
  const { service: svcOverrides = {}, ...rest } = opts;
  const adminToken = await loginAdmin();
  const provider = await registerProvider(rest.provider || {});
  const service = await addService(provider.token, svcOverrides);
  await verifyProvider(adminToken, provider.providerId);
  return {
    adminToken,
    providerToken: provider.token,
    providerId: provider.providerId,
    provider,
    serviceId: service.id,
    service,
  };
}

// ── bookings ────────────────────────────────────────────────────────────────
export async function createBooking(patientToken, { providerId, serviceId, date = '2030-01-15', slot = '09:00 AM', ...rest }) {
  const r = await api()
    .post(`${BASE}/bookings`)
    .set(bearer(patientToken))
    .send({ providerId, serviceId, date, slot, ...rest });
  return r; // caller asserts on status/body
}

// ── OTP boundary mock ─────────────────────────────────────────────────────────
// Call at TOP LEVEL of a test file (vi.mock is hoisted). Valid OTP token is
// '123456'; anything else is rejected — mirroring a real provider's behaviour
// without ever sending an SMS. There is no dev-code path in the app itself.
export const VALID_OTP = '123456';
export function messagebirdMock() {
  return {
    startVerify: async () => ({ ok: true, id: 'test-verify-id', status: 'sent' }),
    confirmVerify: async ({ token }) =>
      token === VALID_OTP ? { ok: true } : { ok: false, error: 'Invalid OTP.' },
    cancelVerify: async () => {},
    sendOtp: async () => ({ ok: true }),
    sendMessageBirdTemplate: async () => ({ ok: true }),
  };
}
