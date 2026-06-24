import { describe, it, expect, beforeAll, vi } from 'vitest';

// Mock the SMS provider boundary (utils/messagebird.js). There is NO dev-code
// bypass in the app — OTP can only be delivered/confirmed by the provider, so
// tests mock that external boundary. Valid token is '123456'.
vi.mock('../utils/messagebird.js', () => ({
  startVerify: async () => ({ ok: true, id: 'test-verify-id', status: 'sent' }),
  confirmVerify: async ({ token }) =>
    token === '123456' ? { ok: true } : { ok: false, error: 'Invalid OTP.' },
  cancelVerify: async () => {},
  sendOtp: async () => ({ ok: true }),
  sendMessageBirdTemplate: async () => ({ ok: true }),
}));

import request from 'supertest';
import app from '../index.js';
import {
  BASE, loginAdmin, registerPatient, registerProvider, uniq, uniquePhone, VALID_OTP,
} from './helpers.js';

describe('/auth', () => {
  describe('login', () => {
    it('rejects missing email', async () => {
      const r = await request(app).post(`${BASE}/auth/login`).send({ password: 'x' });
      expect(r.status).toBe(400);
      expect(r.body.success).toBe(false);
    });

    it('rejects malformed email', async () => {
      const r = await request(app).post(`${BASE}/auth/login`).send({ email: 'not-an-email', password: 'whatever' });
      expect(r.status).toBe(400);
      expect(r.body.message).toMatch(/email/i);
    });

    it('rejects wrong password (no info leak)', async () => {
      const p = await registerPatient();
      const r = await request(app).post(`${BASE}/auth/login`).send({ email: p.email, password: 'definitely-wrong' });
      expect(r.status).toBe(401);
      expect(r.body.success).toBe(false);
      // Same 401 + message whether the user exists or not — no enumeration.
      expect(r.body.message).toMatch(/invalid credentials/i);
    });

    it('issues access + refresh tokens for a patient', async () => {
      const p = await registerPatient();
      const r = await request(app).post(`${BASE}/auth/login`).send({ email: p.email, password: p.password });
      expect(r.status).toBe(200);
      expect(r.body.success).toBe(true);
      expect(r.body.data.token).toMatch(/^eyJ/);
      expect(r.body.data.refreshToken).toMatch(/^eyJ/);
      expect(r.body.data.user.role).toBe('patient');
      expect(r.body.data.dashboardPath).toBe('/user-dashboard');
    });

    it('the env Super Admin can log in and lands on /admin-dashboard', async () => {
      const r = await request(app).post(`${BASE}/auth/login`).send({
        email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD,
      });
      expect(r.status).toBe(200);
      expect(r.body.data.user.role).toBe('admin');
      expect(r.body.data.dashboardPath).toBe('/admin-dashboard');
    });
  });

  describe('JWT verification', () => {
    let token, email;
    beforeAll(async () => {
      const p = await registerPatient();
      token = p.token;
      email = p.email;
    });

    it('/auth/me returns 401 without a token', async () => {
      const r = await request(app).get(`${BASE}/auth/me`);
      expect(r.status).toBe(401);
    });

    it('/auth/me returns 401 with a malformed token', async () => {
      const r = await request(app).get(`${BASE}/auth/me`).set('Authorization', 'Bearer not-a-real-jwt');
      expect(r.status).toBe(401);
    });

    it('/auth/me returns the user with a valid token', async () => {
      const r = await request(app).get(`${BASE}/auth/me`).set('Authorization', `Bearer ${token}`);
      expect(r.status).toBe(200);
      expect(r.body.data.user.email).toBe(email);
    });
  });

  describe('refresh', () => {
    it('exchanges a valid refresh token for a fresh pair', async () => {
      const p = await registerPatient();
      const r = await request(app).post(`${BASE}/auth/refresh`).send({ refreshToken: p.token && (await loginRefresh(p)) });
      expect(r.status).toBe(200);
      expect(r.body.data.token).toMatch(/^eyJ/);
    });

    it('rejects a forged refresh token', async () => {
      const r = await request(app).post(`${BASE}/auth/refresh`).send({ refreshToken: 'aaa.bbb.ccc' });
      expect(r.status).toBe(401);
    });
  });

  describe('privilege escalation guard (signup roles)', () => {
    it('refuses to create an admin via /auth/register', async () => {
      const r = await request(app).post(`${BASE}/auth/register`)
        .send({ name: 'Mallory', email: `mallory-${uniq()}@evil.test`, password: 'password123', role: 'admin' });
      expect(r.status).toBe(400);
      expect(r.body.success).toBe(false);
      expect(r.body.data?.user?.role).toBeUndefined();
    });

    it('still allows a normal patient to register', async () => {
      const r = await request(app).post(`${BASE}/auth/register`)
        .send({ name: 'Real Patient', email: `patient-${uniq()}@example.test`, phone: uniquePhone(), password: 'password123' });
      expect(r.status).toBe(201);
      expect(r.body.data.user.role).toBe('patient');
    });

    it('refuses an elevated role on /auth/send-otp', async () => {
      const r = await request(app).post(`${BASE}/auth/send-otp`).send({ phone: uniquePhone(), role: 'admin' });
      expect(r.status).toBe(400);
    });

    it('refuses an elevated role on /auth/verify-otp', async () => {
      const phone = uniquePhone();
      const send = await request(app).post(`${BASE}/auth/send-otp`).send({ phone, role: 'patient' });
      expect(send.status).toBe(200);
      const r = await request(app).post(`${BASE}/auth/verify-otp`).send({ phone, otp: VALID_OTP, role: 'admin' });
      expect(r.status).toBe(400);
      expect(r.body.data?.user?.role).toBeUndefined();
    });

    // Corporate self-signup is closed — companies are provisioned by the Super
    // Admin (locked role model Q7/Q15), never via a public signup path.
    it('refuses to create a corporate account via /auth/register', async () => {
      const r = await request(app).post(`${BASE}/auth/register`)
        .send({ name: 'Sneaky Corp', email: `corp-${uniq()}@evil.test`, password: 'password123', role: 'corporate' });
      expect(r.status).toBe(400);
      expect(r.body.success).toBe(false);
    });

    it('refuses a corporate role on /auth/verify-otp', async () => {
      const phone = uniquePhone();
      const send = await request(app).post(`${BASE}/auth/send-otp`).send({ phone, role: 'patient' });
      expect(send.status).toBe(200);
      const r = await request(app).post(`${BASE}/auth/verify-otp`).send({ phone, otp: VALID_OTP, role: 'corporate' });
      expect(r.status).toBe(400);
    });
  });

  describe('admin provisioning (V2-NEW-AZ)', () => {
    let adminToken;
    const email = `provisioned-${Date.now()}@example.test`;
    beforeAll(async () => { adminToken = await loginAdmin(); });

    it('forbids a non-admin from provisioning accounts', async () => {
      const p = await registerPatient();
      const prov = await request(app).post(`${BASE}/admin/users`)
        .set('Authorization', `Bearer ${p.token}`)
        .send({ name: 'Nope', email: `nope-${uniq()}@x.test` });
      expect(prov.status).toBe(403);
    });

    it('provisions an account with mustChangePassword and returns the temp password to the admin', async () => {
      const r = await request(app).post(`${BASE}/admin/users`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'New Employee', email, role: 'patient' });
      expect(r.status).toBe(201);
      expect(r.body.data.user.mustChangePassword).toBe(true);
      // The one-time temp password is returned to the provisioning admin
      // (admin-only route) so they can share it securely + emailed to the user.
      expect(r.body.data.temporaryPassword).toMatch(/^Hosp-/);
      expect(r.body.data).toHaveProperty('emailed');
    });

    it('rejects provisioning a duplicate email (409)', async () => {
      const r = await request(app).post(`${BASE}/admin/users`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Dup', email, role: 'patient' });
      expect(r.status).toBe(409);
    });

    it('reset-password mints a fresh temp password that logs in + forces a change', async () => {
      const p = await registerPatient();
      const r = await request(app).post(`${BASE}/admin/users/${p.user.id}/reset-password`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(r.status).toBe(200);
      expect(r.body.data.temporaryPassword).toMatch(/^Hosp-/);
      expect(r.body.data.user.mustChangePassword).toBe(true);
      // The new temp password actually authenticates.
      const login = await request(app).post(`${BASE}/auth/login`)
        .send({ email: p.email, password: r.body.data.temporaryPassword });
      expect(login.status).toBe(200);
    });

    it('reset-password 404s for an unknown user', async () => {
      const r = await request(app).post(`${BASE}/admin/users/nope-does-not-exist/reset-password`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(r.status).toBe(404);
    });

    it('reset-password is admin-only (non-admin → 403)', async () => {
      const p = await registerPatient();
      const r = await request(app).post(`${BASE}/admin/users/${p.user.id}/reset-password`)
        .set('Authorization', `Bearer ${p.token}`);
      expect(r.status).toBe(403);
    });

    it('creates a provider with a chosen type (diagnostic)', async () => {
      const r = await request(app).post(`${BASE}/admin/users`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Diag Co', email: `diag-${uniq()}@example.test`, role: 'provider', providerType: 'diagnostic' });
      expect(r.status).toBe(201);
      const publicProv = await request(app).get(`${BASE}/providers/${r.body.data.user.providerId}`);
      expect(publicProv.status).toBe(404);
      const adminDash = await request(app).get(`${BASE}/admin/dashboard`).set('Authorization', `Bearer ${adminToken}`);
      const providers = adminDash.body.data.providers.items || adminDash.body.data.providers;
      const prov = providers.find((p) => p.id === r.body.data.user.providerId);
      expect(prov.type).toBe('diagnostic');
      expect(prov.status).toBe('pending');
    });

    it('admin can edit a provider type (clinic → hospital)', async () => {
      const r = await request(app).post(`${BASE}/admin/users`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Hosp Co', email: `hosp-${uniq()}@example.test`, role: 'provider' });
      const providerId = r.body.data.user.providerId;
      const upd = await request(app).patch(`${BASE}/admin/providers/${providerId}`)
        .set('Authorization', `Bearer ${adminToken}`).send({ type: 'hospital' });
      expect(upd.status).toBe(200);
      expect(upd.body.data.type).toBe('hospital');
    });

    it('creates a corporate company + HR account; HR logs in to the corporate dashboard', async () => {
      const code = `CO${uniq().replace(/[^a-z0-9]/gi, '').toUpperCase()}`.slice(0, 16);
      const hrEmail = `hr-${uniq()}@example.test`;
      const r = await request(app).post(`${BASE}/admin/companies`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Acme Technologies', code, discountPercent: 25, hrName: 'HR Person', hrEmail });
      expect(r.status).toBe(201);
      expect(r.body.data.company.code).toBe(code);
      expect(r.body.data.company.discountPercent).toBe(25);
      expect(r.body.data.temporaryPassword).toMatch(/^Hosp-/);

      const login = await request(app).post(`${BASE}/auth/login`).send({ email: hrEmail, password: r.body.data.temporaryPassword });
      expect(login.status).toBe(200);
      expect(login.body.data.user.role).toBe('corporate');
      expect(login.body.data.dashboardPath).toBe('/corporate-dashboard');
    });

    it('rejects a duplicate company code (409)', async () => {
      const code = `DUP${uniq().replace(/[^a-z0-9]/gi, '').toUpperCase()}`.slice(0, 16);
      const mk = () => request(app).post(`${BASE}/admin/companies`).set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Dup Co', code, discountPercent: 10, hrName: 'HR', hrEmail: `hr-${uniq()}@example.test` });
      expect((await mk()).status).toBe(201);
      expect((await mk()).status).toBe(409);
    });
  });

  describe('change-password', () => {
    it('rejects a wrong current password (401)', async () => {
      const p = await registerPatient();
      const r = await request(app).post(`${BASE}/auth/change-password`)
        .set('Authorization', `Bearer ${p.token}`)
        .send({ currentPassword: 'wrong-current', newPassword: 'brandNewPass123' });
      expect(r.status).toBe(401);
    });

    it('changes the password; next login uses the new one', async () => {
      const p = await registerPatient();
      const change = await request(app).post(`${BASE}/auth/change-password`)
        .set('Authorization', `Bearer ${p.token}`)
        .send({ currentPassword: p.password, newPassword: 'brandNewPass123' });
      expect(change.status).toBe(200);
      expect(change.body.data.user.mustChangePassword).toBe(false);

      const relogin = await request(app).post(`${BASE}/auth/login`).send({ email: p.email, password: 'brandNewPass123' });
      expect(relogin.status).toBe(200);
    });

    it('rejects a too-short new password (validation 400)', async () => {
      const p = await registerPatient();
      const r = await request(app).post(`${BASE}/auth/change-password`)
        .set('Authorization', `Bearer ${p.token}`)
        .send({ currentPassword: p.password, newPassword: 'short' });
      expect(r.status).toBe(400);
    });
  });

  describe('provider signup hygiene (F6)', () => {
    it('creates a clean storefront — no inherited rating/reviews/doctors', async () => {
      const prov = await registerProvider();
      expect(prov.providerId).toBeTruthy();
      const publicDetail = await request(app).get(`${BASE}/providers/${prov.providerId}`);
      expect(publicDetail.status).toBe(404);
      const ownerDash = await request(app).get(`${BASE}/provider/dashboard`).set('Authorization', `Bearer ${prov.token}`);
      expect(ownerDash.status).toBe(200);
      expect(ownerDash.body.data.provider.rating).toBe(0);
      expect(ownerDash.body.data.provider.reviewCount).toBe(0);
      expect(ownerDash.body.data.provider.doctors).toEqual([]);
      expect(ownerDash.body.data.provider.verified).toBe(false);
      expect(ownerDash.body.data.provider.status).toBe('pending');
    });
  });

  describe('OTP', () => {
    it('send-otp queues via the provider and never returns a code', async () => {
      const r = await request(app).post(`${BASE}/auth/send-otp`).send({ phone: uniquePhone(), role: 'patient' });
      expect(r.status).toBe(200);
      expect(r.body.data.delivery).toBe('queued');
      expect(r.body.data.devCode).toBeUndefined();
    });

    it('rejects malformed phone', async () => {
      const r = await request(app).post(`${BASE}/auth/send-otp`).send({ phone: 'abc' });
      expect(r.status).toBe(400);
    });

    it('rejects a wrong OTP token', async () => {
      const phone = uniquePhone();
      await request(app).post(`${BASE}/auth/send-otp`).send({ phone, role: 'patient' });
      const r = await request(app).post(`${BASE}/auth/verify-otp`).send({ phone, otp: '000000', role: 'patient' });
      expect(r.status).toBe(400);
    });

    it('returns the SAME account on repeat verification — no duplicate (FIX-5 exact match)', async () => {
      const phone = uniquePhone();
      await request(app).post(`${BASE}/auth/send-otp`).send({ phone, role: 'patient' });
      const v1 = await request(app).post(`${BASE}/auth/verify-otp`).send({ phone, otp: VALID_OTP, role: 'patient' });
      expect(v1.status).toBe(200);
      const id1 = v1.body.data.user.id;

      await request(app).post(`${BASE}/auth/send-otp`).send({ phone, role: 'patient' });
      const v2 = await request(app).post(`${BASE}/auth/verify-otp`).send({ phone, otp: VALID_OTP, role: 'patient' });
      expect(v2.status).toBe(200);
      expect(v2.body.data.user.id).toBe(id1);
    });

    it('rejects wrong-portal OTP login for an existing phone without minting a second account', async () => {
      const phone = uniquePhone();
      const patient = await registerPatient({ phone });
      await request(app).post(`${BASE}/auth/send-otp`).send({ phone, role: 'provider' });
      const r = await request(app).post(`${BASE}/auth/verify-otp`).send({ phone, otp: VALID_OTP, role: 'provider' });
      expect(r.status).toBe(403);
      expect(r.body.message).toMatch(/patient account/i);

      const login = await request(app).post(`${BASE}/auth/login`).send({ email: patient.email, password: patient.password });
      expect(login.status).toBe(200);
      expect(login.body.data.user.id).toBe(patient.user.id);
      expect(login.body.data.user.role).toBe('patient');
    });
  });
});

// The refresh-token for a freshly-registered user is returned by register; grab
// it via a login so we exercise the real refresh exchange.
async function loginRefresh(p) {
  const r = await request(app).post(`${BASE}/auth/login`).send({ email: p.email, password: p.password });
  return r.body.data.refreshToken;
}
