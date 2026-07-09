// ENH-4 — Super Admin centralised slot management.
import { describe, it, expect } from 'vitest';
import { api, BASE, bearer, loginAdmin, registerProvider } from './helpers.js';

describe('slot templates (Super Admin)', () => {
  it('creates a template and auto-generates the slot times', async () => {
    const adminToken = await loginAdmin();
    const r = await api()
      .post(`${BASE}/admin/slot-templates`)
      .set(bearer(adminToken))
      .send({ label: 'Morning OPD', startTime: '08:00', endTime: '10:00', durationMinutes: 30, appliesTo: ['services'] });
    expect(r.status).toBe(201);
    expect(r.body.data.slots).toEqual(['08:00 AM', '08:30 AM', '09:00 AM', '09:30 AM']);
    expect(r.body.data.appliesTo).toEqual(['services']);
    expect(r.body.data.active).toBe(true);
  });

  it('rejects a non-admin creating a template', async () => {
    const provider = await registerProvider();
    const r = await api()
      .post(`${BASE}/admin/slot-templates`)
      .set(bearer(provider.token))
      .send({ startTime: '08:00', endTime: '10:00', durationMinutes: 30 });
    expect(r.status).toBe(403);
  });

  it('rejects an invalid duration', async () => {
    const adminToken = await loginAdmin();
    const r = await api()
      .post(`${BASE}/admin/slot-templates`)
      .set(bearer(adminToken))
      .send({ startTime: '08:00', endTime: '10:00', durationMinutes: 25 });
    expect(r.status).toBe(400);
  });

  it('rejects end time before start time', async () => {
    const adminToken = await loginAdmin();
    const r = await api()
      .post(`${BASE}/admin/slot-templates`)
      .set(bearer(adminToken))
      .send({ startTime: '10:00', endTime: '08:00', durationMinutes: 30 });
    expect(r.status).toBe(400);
  });

  it('exposes only active templates on the consumer read endpoint', async () => {
    const adminToken = await loginAdmin();
    const created = await api()
      .post(`${BASE}/admin/slot-templates`)
      .set(bearer(adminToken))
      .send({ startTime: '14:00', endTime: '15:00', durationMinutes: 15 });
    const tplId = created.body.data.id;

    const provider = await registerProvider();
    let list = await api().get(`${BASE}/slot-templates`).set(bearer(provider.token));
    expect(list.status).toBe(200);
    expect(list.body.data.some((t) => t.id === tplId)).toBe(true);

    // Deactivate → should disappear from the consumer feed.
    await api().patch(`${BASE}/admin/slot-templates/${tplId}`).set(bearer(adminToken)).send({ active: false });
    list = await api().get(`${BASE}/slot-templates`).set(bearer(provider.token));
    expect(list.body.data.some((t) => t.id === tplId)).toBe(false);
  });

  it('rejects an update that clears all assignment scopes', async () => {
    const adminToken = await loginAdmin();
    const created = await api()
      .post(`${BASE}/admin/slot-templates`)
      .set(bearer(adminToken))
      .send({ startTime: '08:00', endTime: '09:00', durationMinutes: 15, appliesTo: ['diagnostics'] });
    const upd = await api()
      .patch(`${BASE}/admin/slot-templates/${created.body.data.id}`)
      .set(bearer(adminToken))
      .send({ appliesTo: [] });
    expect(upd.status).toBe(400);
  });

  it('deletes a template', async () => {
    const adminToken = await loginAdmin();
    const created = await api()
      .post(`${BASE}/admin/slot-templates`)
      .set(bearer(adminToken))
      .send({ startTime: '09:00', endTime: '10:00', durationMinutes: 60 });
    const del = await api().delete(`${BASE}/admin/slot-templates/${created.body.data.id}`).set(bearer(adminToken));
    expect(del.status).toBe(200);
  });
});

describe('slot templates are provider-level only — never applied to doctors (QA process rule)', () => {
  it('rejects a doctors scope and keeps doctor slots on the consult-length generator', async () => {
    const adminToken = await loginAdmin();
    // 'doctors' is no longer a valid template scope.
    const rejected = await api()
      .post(`${BASE}/admin/slot-templates`)
      .set(bearer(adminToken))
      .send({ label: 'Evening OPD', startTime: '18:00', endTime: '20:00', durationMinutes: 30, appliesTo: ['doctors'] });
    expect(rejected.status).toBe(400);

    // Even an active all-scope template must not alter a doctor's grid: the
    // doctor's own consultation length + windows stay authoritative.
    const tpl = await api()
      .post(`${BASE}/admin/slot-templates`)
      .set(bearer(adminToken))
      .send({ label: 'Evening window', startTime: '18:00', endTime: '20:00', durationMinutes: 30 });
    expect(tpl.status).toBe(201);

    const provider = await registerProvider();
    const doc = await api()
      .post(`${BASE}/provider/doctors`)
      .set(bearer(provider.token))
      .send({ name: 'Dr Template Test', consultationMinutes: 20, availabilityWindows: [{ start: '18:00', end: '19:00' }] });
    expect(doc.status).toBe(201);

    const r = await api().get(`${BASE}/providers/${provider.providerId}/doctors/${doc.body.data.id}/slots?date=2030-10-01`);
    expect(r.status).toBe(200);
    // 20-min stepping over the doctor's window — templates play no part.
    expect(r.body.data.slots).toEqual(['06:00 PM', '06:20 PM', '06:40 PM']);

    await api().delete(`${BASE}/admin/slot-templates/${tpl.body.data.id}`).set(bearer(adminToken));
  });
});

describe('packages-scope templates drive universal package slots (ENH-4 part 2)', () => {
  it('exposes the template grid as slots on the public universal-packages list', async () => {
    const adminToken = await loginAdmin();
    const tpl = await api()
      .post(`${BASE}/admin/slot-templates`)
      .set(bearer(adminToken))
      .send({ label: 'Package window', startTime: '10:00', endTime: '11:00', durationMinutes: 30, appliesTo: ['packages'] });
    expect(tpl.status).toBe(201);

    const up = await api()
      .post(`${BASE}/admin/universal-packages`)
      .set(bearer(adminToken))
      .send({ name: 'Slot Grid Checkup', indicativePrice: 999 });
    expect(up.status).toBe(201);

    const list = await api().get(`${BASE}/universal-packages`);
    expect(list.status).toBe(200);
    const pkg = list.body.data.find((p) => p.id === up.body.data.id);
    expect(pkg).toBeTruthy();
    expect(pkg.slots).toContain('10:00 AM');
    expect(pkg.slots).toContain('10:30 AM');

    await api().delete(`${BASE}/admin/slot-templates/${tpl.body.data.id}`).set(bearer(adminToken));
  });
});
