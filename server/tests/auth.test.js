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
  });
});
