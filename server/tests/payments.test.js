import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import crypto from 'crypto';
import app from '../index.js';
import { BASE, bearer, registerPatient, registerProvider } from './helpers.js';

let patientToken;

beforeAll(async () => {
  patientToken = (await registerPatient()).token;
});

describe('payments (dark behind PAYMENT_ENABLED)', () => {
  it('order endpoint returns 503 while payments are disabled', async () => {
    const r = await request(app)
      .post('/api/marketplace/payments/order')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ bookingId: 'anything' });
    expect(r.status).toBe(503);
  });

  it('order endpoint still requires auth', async () => {
    const r = await request(app).post('/api/marketplace/payments/order').send({ bookingId: 'x' });
    expect(r.status).toBe(401);
  });

  it('webhook returns 503 when no webhook secret is configured', async () => {
    const r = await request(app)
      .post('/api/marketplace/payments/webhook')
      .send({ event: 'payment.captured' });
    expect(r.status).toBe(503);
  });

  it('webhook rejects an invalid signature (401) before any processing', async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = 'testsecret';
    try {
      const r = await request(app)
        .post('/api/marketplace/payments/webhook')
        .set('x-razorpay-signature', 'deadbeef')
        .send({ event: 'payment.captured' });
      expect(r.status).toBe(401);
    } finally {
      delete process.env.RAZORPAY_WEBHOOK_SECRET;
    }
  });

  it('webhook accepts a correctly-signed payload (acknowledged while payments off)', async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = 'testsecret';
    try {
      const payload = JSON.stringify({ event: 'payment.captured', id: 'evt_test_1' });
      const sig = crypto.createHmac('sha256', 'testsecret').update(payload).digest('hex');
      const r = await request(app)
        .post('/api/marketplace/payments/webhook')
        .set('Content-Type', 'application/json')
        .set('x-razorpay-signature', sig)
        .send(payload);
      expect(r.status).toBe(200);
    } finally {
      delete process.env.RAZORPAY_WEBHOOK_SECRET;
    }
  });

  it('activates provider subscriptions while payments are dark', async () => {
    const provider = await registerProvider();
    const plans = await request(app).get(`${BASE}/subscriptions/plans?role=provider`);
    expect(plans.status).toBe(200);
    const sub = await request(app)
      .post(`${BASE}/subscriptions/subscribe`)
      .set(bearer(provider.token))
      .send({ planId: plans.body.data[0].id, paymentMethod: 'UPI' });
    expect(sub.status).toBe(201);
    expect(sub.body.data.status).toBe('active');
  });
});
