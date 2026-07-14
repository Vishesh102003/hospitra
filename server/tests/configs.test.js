import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../index.js';
import { BASE, bearer, loginAdmin, registerPatient } from './helpers.js';

describe('admin-editable platform configs', () => {
  it('serves the seeded plan/placement catalog and lets admin edit prices', async () => {
    const adminToken = await loginAdmin();

    const cfg = await request(app).get(`${BASE}/admin/configs`).set(bearer(adminToken));
    expect(cfg.status).toBe(200);
    expect(cfg.body.data.subscriptionPlans.length).toBeGreaterThan(0);
    expect(cfg.body.data.adPlacements.length).toBeGreaterThan(0);

    // Bump one plan price + one placement price, save the full arrays back.
    const plans = cfg.body.data.subscriptionPlans.map((p) =>
      p.id === 'plan-provider-basic' ? { ...p, priceMonthly: 1299, commissionPercent: 10 } : p);
    const placements = cfg.body.data.adPlacements.map((p) =>
      p.id === 'home-banner' ? { ...p, pricePerDay: 1800 } : p);
    const saved = await request(app).patch(`${BASE}/admin/configs`).set(bearer(adminToken))
      .send({ subscriptionPlans: plans, adPlacements: placements });
    expect(saved.status).toBe(200);

    // The edit is live on the public read endpoints immediately.
    const publicPlans = await request(app).get(`${BASE}/subscriptions/plans?role=provider`);
    const basic = publicPlans.body.data.find((p) => p.id === 'plan-provider-basic');
    expect(basic.priceMonthly).toBe(1299);
    expect(basic.commissionPercent).toBe(10);

    const publicPlacements = await request(app).get(`${BASE}/ads/placements`);
    expect(publicPlacements.body.data.find((p) => p.id === 'home-banner').pricePerDay).toBe(1800);

    // Subscribing charges the EDITED price.
    const sub = await request(app).post(`${BASE}/subscriptions/subscribe`).set(bearer(adminToken))
      .send({ planId: 'plan-provider-basic' });
    expect(sub.status).toBe(201);
    expect(sub.body.data.priceMonthly).toBe(1299);
  });

  it('rejects non-admin edits', async () => {
    const patient = await registerPatient();
    const denied = await request(app).patch(`${BASE}/admin/configs`).set(bearer(patient.token))
      .send({ subscriptionPlans: [] });
    expect(denied.status).toBe(403);
  });
});
