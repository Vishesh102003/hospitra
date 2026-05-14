import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';

let app;
beforeAll(async () => { ({ default: app } = await import('../index.js')); });

describe('observability endpoints', () => {
  it('/api/health is always 200', async () => {
    const r = await request(app).get('/api/health');
    expect(r.status).toBe(200);
    expect(r.body.success).toBe(true);
  });

  it('/api/ready returns 200', async () => {
    const r = await request(app).get('/api/ready');
    expect(r.status).toBe(200);
  });

  it('/api/health/deep reports per-dependency status', async () => {
    const r = await request(app).get('/api/health/deep');
    // In test env Mongo is intentionally unset → expect 503 with mongo not connected.
    expect([200, 503]).toContain(r.status);
    expect(r.body.checks.mongo).toBeDefined();
    expect(r.body.checks.auth.secretConfigured).toBe(true);
    expect(r.body.checks.messageBird).toBeDefined();
  });

  it('every response carries an X-Request-Id header', async () => {
    const r = await request(app).get('/api/health');
    expect(r.headers['x-request-id']).toMatch(/^[a-f0-9-]+$/);
  });

  it('unknown endpoints return a friendly 404 with requestId', async () => {
    const r = await request(app).get('/api/does-not-exist');
    expect(r.status).toBe(404);
    expect(r.body.success).toBe(false);
    expect(r.body.requestId).toBeTruthy();
  });
});

describe('security middleware', () => {
  it('rejects mass-assignment on /partner-leads (status field stripped)', async () => {
    const r = await request(app)
      .post('/api/marketplace/partner-leads')
      .send({
        name: 'Test Provider',
        email: 'test@example.com',
        phone: '+919999999999',
        status: 'approved',   // attacker-injected — should be stripped
        _id: 'mongo-id-injection',
      });
    expect(r.status).toBe(201);
    expect(r.body.data.status).toBe('new');
    expect(r.body.data._id).toBeUndefined();
  });
});
