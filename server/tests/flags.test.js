import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';

let app;
let adminToken;
let patientToken;

beforeAll(async () => {
  ({ default: app } = await import('../index.js'));
  const admin = await request(app)
    .post('/api/marketplace/auth/login')
    .send({ email: 'admin@hospitra.com', password: 'password123' });
  adminToken = admin.body.data.token;
  const patient = await request(app)
    .post('/api/marketplace/auth/login')
    .send({ email: 'patient@hospitra.com', password: 'password123' });
  patientToken = patient.body.data.token;
});

describe('feature flags', () => {
  describe('GET /flags (public)', () => {
    it('returns public flags, all OFF by default, with no server-only flags leaked', async () => {
      const r = await request(app).get('/api/marketplace/flags');
      expect(r.status).toBe(200);
      const flags = r.body.data;
      // public flags present and false by default
      expect(flags.PAYMENT_ENABLED).toBe(false);
      expect(flags.TELEMED_ENABLED).toBe(false);
      expect(flags.INSURANCE_DISPLAY_ENABLED).toBe(false);
      expect(flags.LOCALE_HI_BETA).toBe(false);
      // server-only flags must never reach the SPA
      expect(flags.WHATSAPP_EN).toBeUndefined();
      expect(flags.DPDP_CONSENT_ENFORCED).toBeUndefined();
    });
  });

  describe('GET /admin/flags', () => {
    it('rejects an unauthenticated caller', async () => {
      const r = await request(app).get('/api/marketplace/admin/flags');
      expect(r.status).toBe(401);
    });

    it('forbids a non-admin', async () => {
      const r = await request(app)
        .get('/api/marketplace/admin/flags')
        .set('Authorization', `Bearer ${patientToken}`);
      expect(r.status).toBe(403);
    });

    it('returns the full flag list (incl. server-only) for an admin', async () => {
      const r = await request(app)
        .get('/api/marketplace/admin/flags')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(r.status).toBe(200);
      const keys = r.body.data.map((f) => f.key);
      expect(keys).toContain('PAYMENT_ENABLED');
      expect(keys).toContain('DPDP_CONSENT_ENFORCED'); // non-public visible to admin
      expect(r.body.data.find((f) => f.key === 'PAYMENT_ENABLED')).toMatchObject({ enabled: false });
    });
  });

  describe('PATCH /admin/flags/:key', () => {
    it('forbids a non-admin from flipping a flag', async () => {
      const r = await request(app)
        .patch('/api/marketplace/admin/flags/PAYMENT_ENABLED')
        .set('Authorization', `Bearer ${patientToken}`)
        .send({ enabled: true });
      expect(r.status).toBe(403);
    });

    it('404s on an unknown flag key', async () => {
      const r = await request(app)
        .patch('/api/marketplace/admin/flags/NOPE_NOT_A_FLAG')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ enabled: true });
      expect(r.status).toBe(404);
    });

    it('rejects a non-boolean enabled value', async () => {
      const r = await request(app)
        .patch('/api/marketplace/admin/flags/PAYMENT_ENABLED')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ enabled: 'banana' });
      expect(r.status).toBe(400);
    });

    it('flips a flag on, reflects it in the public endpoint, and audits it', async () => {
      const flip = await request(app)
        .patch('/api/marketplace/admin/flags/PAYMENT_ENABLED')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ enabled: true });
      expect(flip.status).toBe(200);
      expect(flip.body.data.enabled).toBe(true);
      expect(flip.body.data.updatedBy).toBeTruthy();

      const pub = await request(app).get('/api/marketplace/flags');
      expect(pub.body.data.PAYMENT_ENABLED).toBe(true);

      const audit = await request(app)
        .get('/api/marketplace/admin/flags/audit')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(audit.status).toBe(200);
      expect(audit.body.data.some((e) => e.key === 'PAYMENT_ENABLED' && e.enabled === true)).toBe(true);

      // restore default so the flip doesn't leak into other assertions
      await request(app)
        .patch('/api/marketplace/admin/flags/PAYMENT_ENABLED')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ enabled: false });
    });
  });

  describe('global kill-switch (HOSPITRA_DISABLE_ALL_FLAGGED)', () => {
    it('forces every public flag OFF regardless of stored state', async () => {
      // turn a flag on so we can prove the kill-switch overrides it
      await request(app)
        .patch('/api/marketplace/admin/flags/LOCALE_HI_BETA')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ enabled: true });
      try {
        const before = await request(app).get('/api/marketplace/flags');
        expect(before.body.data.LOCALE_HI_BETA).toBe(true);

        process.env.HOSPITRA_DISABLE_ALL_FLAGGED = 'true';
        const killed = await request(app).get('/api/marketplace/flags');
        expect(killed.body.data.LOCALE_HI_BETA).toBe(false);
        expect(killed.body.data.PAYMENT_ENABLED).toBe(false);
      } finally {
        delete process.env.HOSPITRA_DISABLE_ALL_FLAGGED;
        await request(app)
          .patch('/api/marketplace/admin/flags/LOCALE_HI_BETA')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ enabled: false });
      }
    });
  });
});
