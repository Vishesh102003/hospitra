import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';

// Lazy-import the app inside beforeAll so env vars from setup.js are
// guaranteed to be in place before any module reads them.
let app;
beforeAll(async () => {
  ({ default: app } = await import('../index.js'));
});

describe('/auth', () => {
  describe('login', () => {
    it('rejects missing email', async () => {
      const r = await request(app)
        .post('/api/marketplace/auth/login')
        .send({ password: 'x' });
      expect(r.status).toBe(400);
      expect(r.body.success).toBe(false);
    });

    it('rejects malformed email', async () => {
      const r = await request(app)
        .post('/api/marketplace/auth/login')
        .send({ email: 'not-an-email', password: 'whatever' });
      expect(r.status).toBe(400);
      expect(r.body.message).toMatch(/email/i);
    });

    it('rejects wrong password (no info leak)', async () => {
      const r = await request(app)
        .post('/api/marketplace/auth/login')
        .send({ email: 'patient@hospitra.com', password: 'wrong-password' });
      expect(r.status).toBe(401);
      expect(r.body.success).toBe(false);
      // Server must not reveal "user exists, password wrong" vs "user doesn't exist".
      expect(r.body.message).toMatch(/invalid credentials/i);
    });

    it('issues access + refresh tokens for seeded patient', async () => {
      const r = await request(app)
        .post('/api/marketplace/auth/login')
        .send({ email: 'patient@hospitra.com', password: 'password123' });
      expect(r.status).toBe(200);
      expect(r.body.success).toBe(true);
      expect(r.body.data.token).toMatch(/^eyJ/);
      expect(r.body.data.refreshToken).toMatch(/^eyJ/);
      expect(r.body.data.user.role).toBe('patient');
      expect(r.body.data.dashboardPath).toBe('/user-dashboard');
    });

    it('admin login lands on /admin-dashboard', async () => {
      const r = await request(app)
        .post('/api/marketplace/auth/login')
        .send({ email: 'admin@hospitra.com', password: 'password123' });
      expect(r.status).toBe(200);
      expect(r.body.data.user.role).toBe('admin');
      expect(r.body.data.dashboardPath).toBe('/admin-dashboard');
    });
  });

  describe('JWT verification', () => {
    let token;
    beforeAll(async () => {
      const r = await request(app)
        .post('/api/marketplace/auth/login')
        .send({ email: 'patient@hospitra.com', password: 'password123' });
      token = r.body.data.token;
    });

    it('/auth/me returns 401 without a token', async () => {
      const r = await request(app).get('/api/marketplace/auth/me');
      expect(r.status).toBe(401);
    });

    it('/auth/me returns 401 with a malformed token', async () => {
      const r = await request(app)
        .get('/api/marketplace/auth/me')
        .set('Authorization', 'Bearer not-a-real-jwt');
      expect(r.status).toBe(401);
    });

    it('/auth/me returns the user with a valid token', async () => {
      const r = await request(app)
        .get('/api/marketplace/auth/me')
        .set('Authorization', `Bearer ${token}`);
      expect(r.status).toBe(200);
      expect(r.body.data.user.email).toBe('patient@hospitra.com');
    });
  });

  describe('refresh', () => {
    it('exchanges a valid refresh token for a fresh pair', async () => {
      const login = await request(app)
        .post('/api/marketplace/auth/login')
        .send({ email: 'patient@hospitra.com', password: 'password123' });
      const refresh = login.body.data.refreshToken;
      const r = await request(app)
        .post('/api/marketplace/auth/refresh')
        .send({ refreshToken: refresh });
      expect(r.status).toBe(200);
      expect(r.body.data.token).toMatch(/^eyJ/);
    });

    it('rejects a forged refresh token', async () => {
      const r = await request(app)
        .post('/api/marketplace/auth/refresh')
        .send({ refreshToken: 'aaa.bbb.ccc' });
      expect(r.status).toBe(401);
    });
  });

  describe('privilege escalation guard (signup roles)', () => {
    it('refuses to create an admin via /auth/register', async () => {
      const r = await request(app)
        .post('/api/marketplace/auth/register')
        .send({ name: 'Mallory', email: `mallory-${Date.now()}@evil.test`, password: 'password123', role: 'admin' });
      // Schema rejects the elevated role outright.
      expect(r.status).toBe(400);
      expect(r.body.success).toBe(false);
      expect(r.body.data?.user?.role).toBeUndefined();
    });

    it('still allows a normal patient to register', async () => {
      const r = await request(app)
        .post('/api/marketplace/auth/register')
        .send({ name: 'Real Patient', email: `patient-${Date.now()}@example.test`, password: 'password123' });
      expect(r.status).toBe(201);
      expect(r.body.data.user.role).toBe('patient');
    });

    it('refuses an elevated role on /auth/send-otp', async () => {
      const r = await request(app)
        .post('/api/marketplace/auth/send-otp')
        .send({ phone: '9876500011', role: 'admin' });
      expect(r.status).toBe(400);
    });

    it('refuses an elevated role on /auth/verify-otp', async () => {
      const send = await request(app)
        .post('/api/marketplace/auth/send-otp')
        .send({ phone: '9876500012', role: 'patient' });
      expect(send.status).toBe(200);
      const r = await request(app)
        .post('/api/marketplace/auth/verify-otp')
        .send({ phone: '9876500012', otp: send.body.data.devCode, role: 'admin' });
      expect(r.status).toBe(400);
      expect(r.body.data?.user?.role).toBeUndefined();
    });

    // S0-1: corporate self-signup is closed. Companies are provisioned by the
    // Super Admin and employees by HR (locked role model Q7/Q15); the old path
    // minted a brand-new company + live discount code on a public signup.
    it('refuses to create a corporate account via /auth/register', async () => {
      const r = await request(app)
        .post('/api/marketplace/auth/register')
        .send({ name: 'Sneaky Corp', email: `corp-${Date.now()}@evil.test`, password: 'password123', role: 'corporate' });
      expect(r.status).toBe(400);
      expect(r.body.success).toBe(false);
      expect(r.body.data?.user?.role).toBeUndefined();
    });

    it('refuses a corporate role on /auth/verify-otp', async () => {
      const send = await request(app)
        .post('/api/marketplace/auth/send-otp')
        .send({ phone: '9876500013', role: 'patient' });
      expect(send.status).toBe(200);
      const r = await request(app)
        .post('/api/marketplace/auth/verify-otp')
        .send({ phone: '9876500013', otp: send.body.data.devCode, role: 'corporate' });
      expect(r.status).toBe(400);
      expect(r.body.data?.user?.role).toBeUndefined();
    });
  });

  describe('HR/admin provisioning + force password reset (V2-NEW-AZ)', () => {
    let adminToken;
    const email = `provisioned-${Date.now()}@example.test`;
    let tempPassword;

    beforeAll(async () => {
      const a = await request(app).post('/api/marketplace/auth/login').send({ email: 'admin@hospitra.com', password: 'password123' });
      adminToken = a.body.data.token;
    });

    it('forbids a non-admin from provisioning accounts', async () => {
      const r = await request(app)
        .post('/api/marketplace/auth/register')
        .send({ name: 'Patient User', email: `p-${Date.now()}@x.test`, password: 'password123' });
      const patientToken = r.body.data.token;
      const prov = await request(app)
        .post('/api/marketplace/admin/users')
        .set('Authorization', `Bearer ${patientToken}`)
        .send({ name: 'Nope', email: `nope-${Date.now()}@x.test` });
      expect(prov.status).toBe(403);
    });

    it('admin provisions an account with a temp password + mustChangePassword', async () => {
      const r = await request(app)
        .post('/api/marketplace/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'New Employee', email, role: 'patient' });
      expect(r.status).toBe(201);
      expect(r.body.data.temporaryPassword).toBeTruthy();
      expect(r.body.data.user.mustChangePassword).toBe(true);
      tempPassword = r.body.data.temporaryPassword;
    });

    it('login with the temp password reflects mustChangePassword', async () => {
      const r = await request(app).post('/api/marketplace/auth/login').send({ email, password: tempPassword });
      expect(r.status).toBe(200);
      expect(r.body.data.user.mustChangePassword).toBe(true);
    });

    it('rejects change-password with a wrong current password (401)', async () => {
      const login = await request(app).post('/api/marketplace/auth/login').send({ email, password: tempPassword });
      const r = await request(app)
        .post('/api/marketplace/auth/change-password')
        .set('Authorization', `Bearer ${login.body.data.token}`)
        .send({ currentPassword: 'wrong-temp', newPassword: 'brandNewPass123' });
      expect(r.status).toBe(401);
    });

    it('changes the password and clears the flag; next login is clean', async () => {
      const login = await request(app).post('/api/marketplace/auth/login').send({ email, password: tempPassword });
      const change = await request(app)
        .post('/api/marketplace/auth/change-password')
        .set('Authorization', `Bearer ${login.body.data.token}`)
        .send({ currentPassword: tempPassword, newPassword: 'brandNewPass123' });
      expect(change.status).toBe(200);
      expect(change.body.data.user.mustChangePassword).toBe(false);

      const relogin = await request(app).post('/api/marketplace/auth/login').send({ email, password: 'brandNewPass123' });
      expect(relogin.status).toBe(200);
      expect(relogin.body.data.user.mustChangePassword).toBe(false);
    });

    it('rejects a too-short new password (validation 400, no mutation)', async () => {
      const login = await request(app).post('/api/marketplace/auth/login').send({ email: 'patient@hospitra.com', password: 'password123' });
      const r = await request(app)
        .post('/api/marketplace/auth/change-password')
        .set('Authorization', `Bearer ${login.body.data.token}`)
        .send({ currentPassword: 'password123', newPassword: 'short' });
      expect(r.status).toBe(400);
    });

    it('rejects provisioning a duplicate email (409)', async () => {
      const r = await request(app)
        .post('/api/marketplace/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Dup', email, role: 'patient' });
      expect(r.status).toBe(409);
    });
  });

  describe('provider signup hygiene (F6)', () => {
    it('creates a clean storefront — no inherited rating/reviews/doctors', async () => {
      const email = `prov-${Date.now()}@example.test`;
      const reg = await request(app)
        .post('/api/marketplace/auth/register')
        .send({ name: 'Brand New Clinic', email, password: 'password123', role: 'provider' });
      expect(reg.status).toBe(201);
      const providerId = reg.body.data.user.providerId;
      expect(providerId).toBeTruthy();

      const prov = await request(app).get(`/api/marketplace/providers/${providerId}`);
      expect(prov.status).toBe(200);
      expect(prov.body.data.rating).toBe(0);
      expect(prov.body.data.reviewCount).toBe(0);
      expect(prov.body.data.doctors).toEqual([]);
      expect(prov.body.data.verified).toBe(false);
      expect(prov.body.data.status).toBe('pending');
    });
  });

  describe('OTP', () => {
    it('returns devCode in dev mode (no MessageBird key)', async () => {
      const r = await request(app)
        .post('/api/marketplace/auth/send-otp')
        .send({ phone: '9876543210', role: 'patient' });
      expect(r.status).toBe(200);
      expect(r.body.data.delivery).toBe('dev');
      expect(r.body.data.devCode).toMatch(/^\d{6}$/);
    });

    it('rejects malformed phone', async () => {
      const r = await request(app)
        .post('/api/marketplace/auth/send-otp')
        .send({ phone: 'abc' });
      expect(r.status).toBe(400);
    });

    it('returns the SAME account on repeat verification — no duplicate (FIX-5 exact match)', async () => {
      const phone = '9876512345';
      const s1 = await request(app).post('/api/marketplace/auth/send-otp').send({ phone, role: 'patient' });
      const v1 = await request(app).post('/api/marketplace/auth/verify-otp').send({ phone, otp: s1.body.data.devCode, role: 'patient' });
      expect(v1.status).toBe(200);
      const id1 = v1.body.data.user.id;

      const s2 = await request(app).post('/api/marketplace/auth/send-otp').send({ phone, role: 'patient' });
      const v2 = await request(app).post('/api/marketplace/auth/verify-otp').send({ phone, otp: s2.body.data.devCode, role: 'patient' });
      expect(v2.status).toBe(200);
      expect(v2.body.data.user.id).toBe(id1); // same user, not a second account
    });
  });
});
