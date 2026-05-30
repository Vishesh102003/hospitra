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

describe('/bookings', () => {
  it('requires auth', async () => {
    const r = await request(app).post('/api/marketplace/bookings').send({});
    expect(r.status).toBe(401);
  });

  it('validates required fields', async () => {
    const r = await request(app)
      .post('/api/marketplace/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/provider|service|date|slot/i);
  });

  it('rejects unknown provider/service', async () => {
    const r = await request(app)
      .post('/api/marketplace/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        providerId: 'nope',
        serviceId: 'nope',
        date: '2026-12-01',
        slot: '10:00 AM',
        paymentMethod: 'UPI',
      });
    expect(r.status).toBe(404);
  });

  it('creates a booking against seed catalog and returns enriched payload', async () => {
    const r = await request(app)
      .post('/api/marketplace/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        providerId: 'provider-city-hospital',
        serviceId: 'svc-cardio-consult',
        date: '2026-06-15',
        slot: '10:00 AM',
        paymentMethod: 'UPI',
        patient: { name: 'Test Patient', phone: '+919999999999', email: 't@x.com' },
      });
    expect(r.status).toBe(201);
    expect(r.body.data.bookingId).toMatch(/^HSP\d{6}$/);
    expect(r.body.data.provider.name).toBe('Bangalore City Hospital');
    expect(r.body.data.service.id).toBe('svc-cardio-consult');
    // Seeded patient carries corporateCode=CORP30, so a 30% discount is auto-applied:
    // 800 - 30% = 560.
    expect(r.body.data.discountPercent).toBe(30);
    expect(r.body.data.amount).toBe(560);
    expect(r.body.data.status).toBe('pending');  // hospitals require accept; diagnostics auto-confirm
  });

  it('applies corporate discount via CORP coupon', async () => {
    const r = await request(app)
      .post('/api/marketplace/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        providerId: 'provider-green-diagnostics',
        serviceId: 'svc-cbc',
        date: '2026-06-15',
        slot: '08:30 AM',
        paymentMethod: 'UPI',
        coupon: 'CORP30',
      });
    expect(r.status).toBe(201);
    expect(r.body.data.discountPercent).toBe(30);
    expect(r.body.data.amount).toBeLessThan(350);  // 350 - 30% = 245
  });

  it('rejects a bogus CORP* coupon — no discount (F4 revenue-leak guard)', async () => {
    // patient@hospitra.com carries corporateCode CORP30, but an explicitly
    // supplied junk coupon must NOT grant a discount just because it starts
    // with "CORP" — it has to match a real company on file.
    const r = await request(app)
      .post('/api/marketplace/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        providerId: 'provider-green-diagnostics',
        serviceId: 'svc-cbc',
        date: '2026-06-17',
        slot: '08:30 AM',
        paymentMethod: 'UPI',
        coupon: 'CORPHACK',
      });
    expect(r.status).toBe(201);
    expect(r.body.data.discountPercent).toBe(0);
    expect(r.body.data.amount).toBe(350);  // full price, no discount
  });

  it('books a hospital slot against a specific doctor (V2-08 doctorId)', async () => {
    const r = await request(app)
      .post('/api/marketplace/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        providerId: 'provider-city-hospital',
        serviceId: 'svc-cardio-consult',
        doctorId: 'doc-smith',
        date: '2026-07-01',
        slot: '09:00 AM',
        paymentMethod: 'UPI',
      });
    expect(r.status).toBe(201);
    expect(r.body.data.doctorId).toBe('doc-smith');
  });

  it('rejects a doctorId on a diagnostic centre (booked as a unit)', async () => {
    const r = await request(app)
      .post('/api/marketplace/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        providerId: 'provider-green-diagnostics',
        serviceId: 'svc-cbc',
        doctorId: 'doc-smith',
        date: '2026-07-02',
        slot: '08:30 AM',
        paymentMethod: 'UPI',
      });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/unit|doctor/i);
  });

  it('rejects an unknown doctorId at the provider', async () => {
    const r = await request(app)
      .post('/api/marketplace/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        providerId: 'provider-city-hospital',
        serviceId: 'svc-cardio-consult',
        doctorId: 'doc-nonexistent',
        date: '2026-07-03',
        slot: '09:00 AM',
        paymentMethod: 'UPI',
      });
    expect(r.status).toBe(404);
  });

  it('rejects a double-booked slot (conflict guard → 409)', async () => {
    const payload = {
      providerId: 'provider-family-clinic',
      serviceId: 'svc-family-consult',
      date: '2026-07-05',
      slot: '03:30 PM',
      paymentMethod: 'UPI',
    };
    const first = await request(app)
      .post('/api/marketplace/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);
    expect(first.status).toBe(201);

    const second = await request(app)
      .post('/api/marketplace/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);
    expect(second.status).toBe(409);
  });

  it('cancels a booking the user owns', async () => {
    const create = await request(app)
      .post('/api/marketplace/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        providerId: 'provider-family-clinic',
        serviceId: 'svc-family-consult',
        date: '2026-06-20',
        slot: '12:00 PM',
        paymentMethod: 'UPI',
      });
    const bookingId = create.body.data.id;
    const cancel = await request(app)
      .patch(`/api/marketplace/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${token}`);
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.status).toBe('cancelled');
  });
});
