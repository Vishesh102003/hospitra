import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';

let app;
let adminToken;
let patientToken;

const setFlag = (enabled) => request(app)
  .patch('/api/marketplace/admin/flags/INSURANCE_DISPLAY_ENABLED')
  .set('Authorization', `Bearer ${adminToken}`)
  .send({ enabled });

beforeAll(async () => {
  ({ default: app } = await import('../index.js'));
  const a = await request(app).post('/api/marketplace/auth/login').send({ email: 'admin@hospitra.com', password: 'password123' });
  adminToken = a.body.data.token;
  const p = await request(app).post('/api/marketplace/auth/login').send({ email: 'patient@hospitra.com', password: 'password123' });
  patientToken = p.body.data.token;
});

describe('insurance display shell — disabled by default', () => {
  it('policy wallet returns 503 while INSURANCE_DISPLAY_ENABLED is off', async () => {
    const r = await request(app).get('/api/marketplace/insurance/policies').set('Authorization', `Bearer ${patientToken}`);
    expect(r.status).toBe(503);
  });
  it('network list returns 503 while disabled', async () => {
    const r = await request(app).get('/api/marketplace/insurance/network');
    expect(r.status).toBe(503);
  });
});

describe('insurance display shell — when enabled', () => {
  beforeAll(async () => { await setFlag(true); });
  afterAll(async () => { await setFlag(false); });

  it('exposes the curated cashless network', async () => {
    const r = await request(app).get('/api/marketplace/insurance/network');
    expect(r.status).toBe(200);
    expect(r.body.data.insurers.length).toBeGreaterThan(0);
  });

  it('records a policy and returns it with the number masked (PHI)', async () => {
    const add = await request(app)
      .post('/api/marketplace/insurance/policies')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ insurer: 'Star Health', policyNumber: 'SH1234567890' });
    expect(add.status).toBe(201);
    expect(add.body.data.insurer).toBe('Star Health');
    expect(add.body.data.policyNumber).toBe('••••7890');         // masked
    expect(add.body.data.policyNumber).not.toContain('1234567'); // raw never leaks

    const list = await request(app).get('/api/marketplace/insurance/policies').set('Authorization', `Bearer ${patientToken}`);
    expect(list.status).toBe(200);
    expect(list.body.data.some((p) => p.policyNumber === '••••7890')).toBe(true);
  });

  it('still requires auth for the wallet', async () => {
    const r = await request(app).get('/api/marketplace/insurance/policies');
    expect(r.status).toBe(401);
  });

  it('deletes a policy from the wallet', async () => {
    const add = await request(app)
      .post('/api/marketplace/insurance/policies')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ insurer: 'HDFC ERGO', policyNumber: 'HE9999000011' });
    const policyId = add.body.data.id;
    const del = await request(app)
      .delete(`/api/marketplace/insurance/policies/${policyId}`)
      .set('Authorization', `Bearer ${patientToken}`);
    expect(del.status).toBe(200);
    const list = await request(app).get('/api/marketplace/insurance/policies').set('Authorization', `Bearer ${patientToken}`);
    expect(list.body.data.some((p) => p.id === policyId)).toBe(false);
  });

  it('includes the policy (masked) in the DPDP data-export (§9 portability)', async () => {
    await request(app)
      .post('/api/marketplace/insurance/policies')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ insurer: 'Niva Bupa', policyNumber: 'NB55554444' });
    const exp = await request(app).get('/api/marketplace/user/data-export').set('Authorization', `Bearer ${patientToken}`);
    expect(exp.status).toBe(200);
    const payload = JSON.parse(exp.text);
    expect(Array.isArray(payload.insurancePolicies)).toBe(true);
    expect(payload.insurancePolicies.some((p) => p.insurer === 'Niva Bupa' && p.policyNumber === '••••4444')).toBe(true);
  });
});
