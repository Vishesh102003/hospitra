import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';

let app;
let token;
beforeAll(async () => {
  ({ default: app } = await import('../index.js'));
  const r = await request(app)
    .post('/api/marketplace/auth/login')
    .send({ email: 'patient@hospitra.com', password: 'password123' });
  token = r.body.data.token;
});

describe('DPDP Act 2023 endpoints', () => {
  it('requires auth for data export', async () => {
    const r = await request(app).get('/api/marketplace/user/data-export');
    expect(r.status).toBe(401);
  });

  it('returns a JSON data export with the rights section', async () => {
    const r = await request(app)
      .get('/api/marketplace/user/data-export')
      .set('Authorization', `Bearer ${token}`);
    expect(r.status).toBe(200);
    // The endpoint streams a downloadable JSON attachment.
    expect(r.headers['content-type']).toMatch(/application\/json/);
    expect(r.headers['content-disposition']).toMatch(/attachment/);
    const payload = JSON.parse(r.text);
    expect(payload.exportFormat).toBe('hospitra-dpdp-v1');
    expect(payload.dataPrincipal.email).toBe('patient@hospitra.com');
    expect(Array.isArray(payload.bookings)).toBe(true);
    expect(payload.rights).toBeTruthy();
    expect(payload.rights.erasure).toMatch(/30-day/i);
  });

  it('rejects delete request without the confirm phrase', async () => {
    const r = await request(app)
      .delete('/api/marketplace/user/account')
      .set('Authorization', `Bearer ${token}`)
      .send({ confirm: 'YES' });
    expect(r.status).toBe(400);
  });

  it('schedules deletion with 30-day grace and lets user cancel', async () => {
    const schedule = await request(app)
      .delete('/api/marketplace/user/account')
      .set('Authorization', `Bearer ${token}`)
      .send({ confirm: 'DELETE MY ACCOUNT', reason: 'moving abroad' });
    expect(schedule.status).toBe(200);
    expect(schedule.body.data.status).toBe('scheduled');
    expect(schedule.body.data.scheduledPurgeAt).toBeTruthy();
    // 30 days out (allow ±1 day for clock skew between request + assertion).
    const days = (Date.parse(schedule.body.data.scheduledPurgeAt) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29);
    expect(days).toBeLessThan(31);

    // Cancel — the user changed their mind.
    const cancel = await request(app)
      .post('/api/marketplace/user/account/cancel-deletion')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.status).toBe('cancelled');
  });

  it('returns 404 when cancelling without a pending request', async () => {
    const r = await request(app)
      .post('/api/marketplace/user/account/cancel-deletion')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    // Cancel was already issued in the previous test; calling again → 404.
    expect(r.status).toBe(404);
  });
});

describe('DPDP consent (§6) + retention (§8)', () => {
  it('serves the public policy with purposes, retention schedule and enforced flag', async () => {
    const r = await request(app).get('/api/marketplace/dpdp/policy');
    expect(r.status).toBe(200);
    expect(r.body.data.policyVersion).toBeTruthy();
    expect(r.body.data.purposes.find((p) => p.key === 'essential')?.required).toBe(true);
    expect(Array.isArray(r.body.data.retentionSchedule)).toBe(true);
    // DPDP_CONSENT_ENFORCED defaults OFF — consent is recorded but not blocking.
    expect(r.body.data.enforced).toBe(false);
  });

  it('records anonymous (first-visit) consent and forces required purposes ON', async () => {
    const r = await request(app)
      .post('/api/marketplace/dpdp/consent')
      .send({ anonId: 'anon-test-123', purposes: { essential: false, analytics: true, marketing: false } });
    expect(r.status).toBe(201);
    expect(r.body.data.purposes.essential).toBe(true);   // required → forced on
    expect(r.body.data.purposes.analytics).toBe(true);
    expect(r.body.data.purposes.marketing).toBe(false);
  });

  it('rejects an anonymous consent post with no anonId', async () => {
    const r = await request(app)
      .post('/api/marketplace/dpdp/consent')
      .send({ purposes: { analytics: true } });
    expect(r.status).toBe(400);
  });

  it('records + reads back a signed-in user\'s consent', async () => {
    const save = await request(app)
      .post('/api/marketplace/dpdp/consent')
      .set('Authorization', `Bearer ${token}`)
      .send({ purposes: { analytics: true, marketing: true } });
    expect(save.status).toBe(201);

    const get = await request(app)
      .get('/api/marketplace/dpdp/consent')
      .set('Authorization', `Bearer ${token}`);
    expect(get.status).toBe(200);
    expect(get.body.data.purposes.analytics).toBe(true);
    expect(get.body.data.purposes.marketing).toBe(true);
    expect(get.body.data.purposes.essential).toBe(true);
  });
});
