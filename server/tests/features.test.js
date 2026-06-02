// Tests for the PRD-completion features added this session:
// rejection alternates, family CRUD, availability slot management,
// follow-up scheduling, corporate B2B pipeline.
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';

let app, patientToken, providerToken, adminToken;

beforeAll(async () => {
  ({ default: app } = await import('../index.js'));
  const [pt, pr, ad] = await Promise.all([
    request(app).post('/api/marketplace/auth/login').send({ email: 'patient@hospitra.com', password: 'password123' }),
    request(app).post('/api/marketplace/auth/login').send({ email: 'provider@hospitra.com', password: 'password123' }),
    request(app).post('/api/marketplace/auth/login').send({ email: 'admin@hospitra.com', password: 'password123' }),
  ]);
  patientToken = pt.body.data.token;
  providerToken = pr.body.data.token;
  adminToken = ad.body.data.token;
});

describe('Provider rejection → alternates', () => {
  it('attaches up to 3 nearby alternates when a provider rejects a booking', async () => {
    // Patient books a cardiology consult.
    const book = await request(app)
      .post('/api/marketplace/bookings')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        providerId: 'provider-city-hospital',
        serviceId: 'svc-cardio-consult',
        date: '2026-07-01',
        slot: '10:00 AM',
        paymentMethod: 'UPI',
      });
    expect(book.status).toBe(201);
    const bookingId = book.body.data.id;

    // Provider rejects.
    const reject = await request(app)
      .patch(`/api/marketplace/provider/bookings/${bookingId}/status`)
      .set('Authorization', `Bearer ${providerToken}`)
      .send({ status: 'rejected', rejectionReason: 'Doctor unavailable.' });
    expect(reject.status).toBe(200);
    expect(reject.body.data.status).toBe('rejected');
    expect(reject.body.data.rejectionReason).toBe('Doctor unavailable.');
    // Alternates: providers other than the original that offer the same serviceType/specialty.
    expect(Array.isArray(reject.body.data.alternates)).toBe(true);
    if (reject.body.data.alternates.length) {
      const alt = reject.body.data.alternates[0];
      expect(alt.id).not.toBe('provider-city-hospital');
      expect(alt.name).toBeTruthy();
      expect(typeof alt.distanceKm).toBe('number');
    }
  });

  it('refuses providers updating bookings that are not theirs (ownership check)', async () => {
    // Patient books at the Family Clinic (not provider-user-demo's storefront).
    const book = await request(app)
      .post('/api/marketplace/bookings')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        providerId: 'provider-family-clinic',
        serviceId: 'svc-family-consult',
        date: '2026-07-05',
        slot: '12:00 PM',
        paymentMethod: 'UPI',
      });
    const bookingId = book.body.data.id;
    // City Hospital provider tries to reject a Family Clinic booking → 403.
    const reject = await request(app)
      .patch(`/api/marketplace/provider/bookings/${bookingId}/status`)
      .set('Authorization', `Bearer ${providerToken}`)
      .send({ status: 'rejected' });
    expect(reject.status).toBe(403);
  });
});

describe('Family CRUD', () => {
  let createdId;

  it('adds a family member with a unique HSP-FAM-XXXXXX id', async () => {
    const r = await request(app)
      .post('/api/marketplace/user/family')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ name: 'Test Spouse', relation: 'Spouse', age: 35, bloodGroup: 'O+', allergies: 'Penicillin' });
    expect(r.status).toBe(201);
    expect(r.body.data.uniqueId).toMatch(/^HSP-FAM-\d{6}$/);
    expect(r.body.data.name).toBe('Test Spouse');
    createdId = r.body.data.id;
  });

  it('validates relation must be one of the allowed values', async () => {
    const r = await request(app)
      .post('/api/marketplace/user/family')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ name: 'Nope', relation: 'Pet' });
    expect(r.status).toBe(400);
  });

  it('updates an existing family member', async () => {
    const r = await request(app)
      .patch(`/api/marketplace/user/family/${createdId}`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ age: 36, conditions: 'Type 2 diabetes' });
    expect(r.status).toBe(200);
    expect(r.body.data.age).toBe(36);
    expect(r.body.data.conditions).toBe('Type 2 diabetes');
  });

  it('lists all family members for the user', async () => {
    const r = await request(app)
      .get('/api/marketplace/user/family')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(r.status).toBe(200);
    expect(r.body.data.some((m) => m.id === createdId)).toBe(true);
  });

  it('removes a family member', async () => {
    const r = await request(app)
      .delete(`/api/marketplace/user/family/${createdId}`)
      .set('Authorization', `Bearer ${patientToken}`);
    expect(r.status).toBe(200);
    const after = await request(app)
      .get('/api/marketplace/user/family')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(after.body.data.some((m) => m.id === createdId)).toBe(false);
  });

  it('returns 404 when removing a non-existent member', async () => {
    const r = await request(app)
      .delete('/api/marketplace/user/family/HSP-FAM-NONE')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(r.status).toBe(404);
  });
});

describe('Provider availability slot management', () => {
  it('rejects a malformed slot string', async () => {
    const r = await request(app)
      .patch('/api/marketplace/provider/availability')
      .set('Authorization', `Bearer ${providerToken}`)
      .send({ slots: ['25:99 XM'] });
    expect(r.status).toBe(400);
  });

  it('updates storefront-wide availability slots', async () => {
    const r = await request(app)
      .patch('/api/marketplace/provider/availability')
      .set('Authorization', `Bearer ${providerToken}`)
      .send({ slots: ['09:00 AM', '11:30 AM', '04:00 PM'] });
    expect(r.status).toBe(200);
    expect(r.body.data.availability).toEqual(['09:00 AM', '11:30 AM', '04:00 PM']);
  });

  it('overrides a single service\'s slots without disturbing storefront defaults', async () => {
    const r = await request(app)
      .patch('/api/marketplace/provider/services/svc-cardio-consult/availability')
      .set('Authorization', `Bearer ${providerToken}`)
      .send({ slots: ['Now'] });
    expect(r.status).toBe(200);
    expect(r.body.data.availability).toEqual(['Now']);
    expect(r.body.data.slotsOverride).toBe(true);
  });

  it('adds a provider service through the dashboard API', async () => {
    const r = await request(app)
      .post('/api/marketplace/provider/services')
      .set('Authorization', `Bearer ${providerToken}`)
      .send({
        name: 'Sports Injury Consultation',
        category: 'Doctor consultation',
        serviceType: 'Doctor Appointments',
        price: 700,
        duration: '25 min',
        preparation: 'Carry previous scans if available.',
      });
    expect(r.status).toBe(201);
    expect(r.body.data.providerId).toBe('provider-city-hospital');
    expect(r.body.data.name).toBe('Sports Injury Consultation');
  });
});

describe('Provider document/report/ads security', () => {
  it('stores KYC documents behind an authenticated file endpoint', async () => {
    const upload = await request(app)
      .post('/api/marketplace/provider/kyc/documents')
      .set('Authorization', `Bearer ${providerToken}`)
      .field('type', 'registration_cert')
      .attach('file', Buffer.from('%PDF-1.4 fake registration'), { filename: 'registration.pdf', contentType: 'application/pdf' });
    expect(upload.status).toBe(201);
    expect(upload.body.data.url).toMatch(/^\/api\/marketplace\/provider\/kyc\/documents\/.+\/file$/);

    const unauthenticated = await request(app).get(upload.body.data.url);
    expect(unauthenticated.status).toBe(401);

    const authorised = await request(app)
      .get(upload.body.data.url)
      .set('Authorization', `Bearer ${providerToken}`);
    expect(authorised.status).toBe(200);
    expect(authorised.headers['cache-control']).toBe('no-store');
  });

  it('prevents a provider uploading reports for another storefront booking', async () => {
    const book = await request(app)
      .post('/api/marketplace/bookings')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        providerId: 'provider-family-clinic',
        serviceId: 'svc-family-consult',
        date: '2026-08-01',
        slot: '12:00 PM',
        paymentMethod: 'UPI',
      });

    const r = await request(app)
      .post('/api/marketplace/provider/reports')
      .set('Authorization', `Bearer ${providerToken}`)
      .send({ bookingId: book.body.data.id, title: 'Follow-up notes', summary: 'Not allowed.' });
    expect(r.status).toBe(403);
  });

  it('sanitises provider ad CTA URLs to same-site paths', async () => {
    const r = await request(app)
      .post('/api/marketplace/provider/ads')
      .set('Authorization', `Bearer ${providerToken}`)
      .send({
        placementId: 'home-banner',
        headline: 'Cardiology camp',
        ctaUrl: 'javascript:alert(1)',
      });
    expect(r.status).toBe(201);
    expect(r.body.data.ctaUrl).toBe('/providers/provider-city-hospital');
  });
});

describe('Follow-up scheduling', () => {
  it('creates a follow-up referencing the original booking', async () => {
    const orig = await request(app)
      .post('/api/marketplace/bookings')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        providerId: 'provider-green-diagnostics',
        serviceId: 'svc-cbc',
        date: '2026-07-10',
        slot: '08:30 AM',
        paymentMethod: 'UPI',
      });
    const followUp = await request(app)
      .post(`/api/marketplace/bookings/${orig.body.data.id}/follow-up`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({});  // server defaults date+slot
    expect(followUp.status).toBe(201);
    expect(followUp.body.data.followUpOf).toBe(orig.body.data.bookingId);
    expect(followUp.body.data.providerId).toBe('provider-green-diagnostics');
    expect(followUp.body.data.serviceId).toBe('svc-cbc');
  });

  it('refuses follow-up on a booking the user does not own (404, enumeration-safe)', async () => {
    // Provider token can't follow up on a patient's booking. Returns 404 (not
    // 403) to match /cancel and avoid leaking that the booking id exists (F14).
    const orig = await request(app)
      .post('/api/marketplace/bookings')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        providerId: 'provider-family-clinic',
        serviceId: 'svc-family-consult',
        date: '2026-07-15',
        slot: '12:00 PM',
        paymentMethod: 'UPI',
      });
    const r = await request(app)
      .post(`/api/marketplace/bookings/${orig.body.data.id}/follow-up`)
      .set('Authorization', `Bearer ${providerToken}`)
      .send({});
    expect(r.status).toBe(404);
  });
});

describe('Corporate B2B sales pipeline', () => {
  let pipelineId;

  it('captures a new corporate lead (public endpoint, no auth)', async () => {
    const r = await request(app)
      .post('/api/marketplace/corporate/b2b/requests')
      .send({
        companyName: 'Acme Corp',
        contactName: 'Jane HR',
        email: 'jane@acme-test.com',
        phone: '+919876543210',
        employees: 250,
        serviceTypes: ['annual_checkup', 'wellness_program'],
        notes: 'Looking for Q3 rollout.',
      });
    expect(r.status).toBe(201);
    expect(r.body.data.pipelineNumber).toMatch(/^B2B\d{6}$/);
    expect(r.body.data.status).toBe('requested');
    pipelineId = r.body.data.id;
  });

  it('validates serviceTypes are from the allowlist', async () => {
    const r = await request(app)
      .post('/api/marketplace/corporate/b2b/requests')
      .send({
        companyName: 'Bad Corp',
        contactName: 'X',
        email: 'x@y.com',
        phone: '+919999999999',
        employees: 10,
        serviceTypes: ['quantum_acupuncture'],
      });
    expect(r.status).toBe(400);
  });

  it('admin records requirement analysis → moves to "analysing"', async () => {
    const r = await request(app)
      .patch(`/api/marketplace/admin/b2b/pipelines/${pipelineId}/analysis`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ notes: 'Mid-size team. Recommend annual checkup + wellness Q3.', priority: 'high' });
    expect(r.status).toBe(200);
    expect(r.body.data.status).toBe('analysing');
    expect(r.body.data.analysis.notes).toMatch(/annual checkup/i);
  });

  it('admin sends a quotation with GST math → "quoted"', async () => {
    const r = await request(app)
      .patch(`/api/marketplace/admin/b2b/pipelines/${pipelineId}/quotation`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        lineItems: [
          { service: 'Annual checkup × 250', qty: 250, unitPrice: 2000 },
          { service: 'Wellness sessions × 4', qty: 4, unitPrice: 25000 },
        ],
        validityDays: 30,
      });
    expect(r.status).toBe(200);
    expect(r.body.data.status).toBe('quoted');
    expect(r.body.data.quotation.subtotal).toBe(600_000);   // 250*2000 + 4*25000
    expect(r.body.data.quotation.gst).toBe(108_000);        // 18%
    expect(r.body.data.quotation.total).toBe(708_000);
  });

  it('rejects accept without the confirmation phrase', async () => {
    const r = await request(app)
      .patch(`/api/marketplace/corporate/b2b/pipelines/${pipelineId}/accept`)
      .set('Authorization', `Bearer ${adminToken}`)  // admin can bypass corporate ownership
      .send({ confirm: 'yes' });
    expect(r.status).toBe(400);
  });

  it('admin (acting as corporate) accepts the quotation → "accepted"', async () => {
    const r = await request(app)
      .patch(`/api/marketplace/corporate/b2b/pipelines/${pipelineId}/accept`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ confirm: 'I ACCEPT THIS QUOTATION' });
    expect(r.status).toBe(200);
    expect(r.body.data.status).toBe('accepted');
    expect(r.body.data.quotation.acceptedAt).toBeTruthy();
  });

  it('admin drafts an agreement → "agreement_sent"', async () => {
    const r = await request(app)
      .patch(`/api/marketplace/admin/b2b/pipelines/${pipelineId}/agreement`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        terms: 'Hospitra will deliver annual checkups + wellness sessions per quotation. Payment 30 days from invoice. Termination with 30 days notice.',
        startDate: '2026-08-01',
        endDate: '2027-07-31',
      });
    expect(r.status).toBe(200);
    expect(r.body.data.status).toBe('agreement_sent');
    expect(r.body.data.agreement.agreementNumber).toBeTruthy();
  });

  it('corporate signs the agreement → "signed"', async () => {
    const r = await request(app)
      .patch(`/api/marketplace/corporate/b2b/pipelines/${pipelineId}/sign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ confirm: 'I AGREE TO THESE TERMS', signedName: 'Jane HR (CFO)' });
    expect(r.status).toBe(200);
    expect(r.body.data.status).toBe('signed');
    expect(r.body.data.agreement.signedBy).toBe('Jane HR (CFO)');
    expect(r.body.data.agreement.signedAt).toBeTruthy();
  });

  it('admin schedules a service execution → "scheduling"', async () => {
    const r = await request(app)
      .post(`/api/marketplace/admin/b2b/pipelines/${pipelineId}/scheduled-services`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'annual_checkup',
        date: '2026-09-15',
        location: 'Whitefield HQ',
        mode: 'on_site',
      });
    expect(r.status).toBe(201);
    expect(r.body.data.status).toBe('scheduled');
  });

  it('refuses scheduling before the agreement is signed', async () => {
    // Create a fresh pipeline that's still in "requested" state.
    const fresh = await request(app)
      .post('/api/marketplace/corporate/b2b/requests')
      .send({
        companyName: 'Fresh Corp',
        contactName: 'Alice',
        email: 'alice@fresh-corp.com',
        phone: '+919999999998',
        employees: 5,
        serviceTypes: ['mental_health'],
      });
    expect(fresh.status).toBe(201);
    const r = await request(app)
      .post(`/api/marketplace/admin/b2b/pipelines/${fresh.body.data.id}/scheduled-services`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ type: 'mental_health', date: '2026-09-15', location: 'Office' });
    expect(r.status).toBe(409);
  });

  it('admin can list every pipeline; counts reflect activity', async () => {
    const r = await request(app)
      .get('/api/marketplace/admin/b2b/pipelines')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(r.status).toBe(200);
    expect(r.body.data.length).toBeGreaterThanOrEqual(2);
    const found = r.body.data.find((p) => p.id === pipelineId);
    expect(found).toBeTruthy();
    expect(found.latestTimelineEntry).toBeTruthy();
  });
});

describe('B2B pipeline ownership (IDOR regression)', () => {
  let corporateToken, foreignPipelineId;

  beforeAll(async () => {
    const corp = await request(app)
      .post('/api/marketplace/auth/login')
      .send({ email: 'corporate@hospitra.com', password: 'password123' });
    corporateToken = corp.body.data.token;
    // A pipeline that belongs to a DIFFERENT company (not the seeded
    // corporate user's "Acme Technologies"): no companyId, foreign email.
    const fresh = await request(app)
      .post('/api/marketplace/corporate/b2b/requests')
      .send({
        companyName: 'Outsider Industries',
        contactName: 'Not You',
        email: 'owner@outsider-industries.test',
        phone: '+919812345678',
        employees: 42,
        serviceTypes: ['annual_checkup'],
      });
    foreignPipelineId = fresh.body.data.id;
  });

  it('forbids a corporate user from rejecting another company\'s quotation', async () => {
    const r = await request(app)
      .patch(`/api/marketplace/corporate/b2b/pipelines/${foreignPipelineId}/reject`)
      .set('Authorization', `Bearer ${corporateToken}`)
      .send({ reason: 'sabotage attempt' });
    expect(r.status).toBe(403);
  });

  it('forbids a corporate user from e-signing another company\'s agreement', async () => {
    const r = await request(app)
      .patch(`/api/marketplace/corporate/b2b/pipelines/${foreignPipelineId}/sign`)
      .set('Authorization', `Bearer ${corporateToken}`)
      .send({ confirm: 'I AGREE TO THESE TERMS', signedName: 'Impersonator' });
    expect(r.status).toBe(403);
  });

  it('still lets an admin operate on any pipeline', async () => {
    const r = await request(app)
      .patch(`/api/marketplace/corporate/b2b/pipelines/${foreignPipelineId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'legitimate admin action' });
    // Admin bypasses ownership; reject is valid even before a quotation here
    // returns 400 ("no quotation"), proving the 403 gate did NOT fire.
    expect(r.status).not.toBe(403);
  });
});

describe('List endpoint pagination (F7)', () => {
  it('returns the full seed set by default but honours ?limit / ?offset', async () => {
    const all = await request(app).get('/api/marketplace/providers');
    expect(all.status).toBe(200);
    expect(Array.isArray(all.body.data)).toBe(true);
    const total = all.body.data.length;
    expect(total).toBeGreaterThanOrEqual(4);  // seed providers
    expect(total).toBeLessThanOrEqual(500);   // hard cap — never unbounded

    const one = await request(app).get('/api/marketplace/providers?limit=1');
    expect(one.body.data).toHaveLength(1);
    expect(one.body.data[0].id).toBe(all.body.data[0].id);

    const offset = await request(app).get('/api/marketplace/providers?limit=2&offset=1');
    expect(offset.body.data).toHaveLength(Math.min(2, total - 1));
    expect(offset.body.data[0].id).toBe(all.body.data[1].id);
  });

  it('caps an over-large ?limit (cannot request an unbounded payload)', async () => {
    const r = await request(app).get('/api/marketplace/providers?limit=999999');
    expect(r.status).toBe(200);
    expect(r.body.data.length).toBeLessThanOrEqual(500);
  });
});

describe('Search by doctor name (V2-21)', () => {
  it('matches a provider by doctor name (case-insensitive substring)', async () => {
    const r = await request(app).get('/api/marketplace/search?doctor=meera');
    expect(r.status).toBe(200);
    const ids = r.body.data.providers.map((p) => p.id);
    // Seed: provider-city-hospital has Dr. Meera Nair on its doctors[].
    expect(ids).toContain('provider-city-hospital');
  });

  it('returns no providers for an unknown doctor name', async () => {
    const r = await request(app).get('/api/marketplace/search?doctor=zzznoone');
    expect(r.status).toBe(200);
    expect(r.body.data.providers).toEqual([]);
  });

  it('ignores empty ?doctor= (no filtering applied)', async () => {
    const baseline = await request(app).get('/api/marketplace/search');
    const empty = await request(app).get('/api/marketplace/search?doctor=');
    expect(empty.body.data.providers.length).toBe(baseline.body.data.providers.length);
  });
});
