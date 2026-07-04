// ENH-4 — Super Admin centralised slot management.
import { describe, it, expect } from 'vitest';
import { api, BASE, bearer, loginAdmin, registerProvider } from './helpers.js';

describe('slot templates (Super Admin)', () => {
  it('creates a template and auto-generates the slot times', async () => {
    const adminToken = await loginAdmin();
    const r = await api()
      .post(`${BASE}/admin/slot-templates`)
      .set(bearer(adminToken))
      .send({ label: 'Morning OPD', startTime: '08:00', endTime: '10:00', durationMinutes: 30, appliesTo: ['doctors'] });
    expect(r.status).toBe(201);
    expect(r.body.data.slots).toEqual(['08:00 AM', '08:30 AM', '09:00 AM', '09:30 AM']);
    expect(r.body.data.appliesTo).toEqual(['doctors']);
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
      .send({ startTime: '08:00', endTime: '09:00', durationMinutes: 15, appliesTo: ['doctors'] });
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
