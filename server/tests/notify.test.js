import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { resolveChannel } from '../utils/notify.js';

let app;
let adminToken;

const setFlag = (enabled) => request(app)
  .patch('/api/marketplace/admin/flags/WHATSAPP_EN')
  .set('Authorization', `Bearer ${adminToken}`)
  .send({ enabled });

beforeAll(async () => {
  ({ default: app } = await import('../index.js'));
  const a = await request(app).post('/api/marketplace/auth/login').send({ email: 'admin@hospitra.com', password: 'password123' });
  adminToken = a.body.data.token;
});

describe('notification channel resolver (WHATSAPP_EN gate)', () => {
  it('falls back WhatsApp → SMS while WHATSAPP_EN is off (never dropped)', () => {
    expect(resolveChannel('WhatsApp')).toBe('sms');
  });

  it('passes Email / SMS / Dashboard through unchanged', () => {
    expect(resolveChannel('Email')).toBe('email');
    expect(resolveChannel('SMS')).toBe('sms');
    expect(resolveChannel('Dashboard')).toBe('dashboard');
  });

  it('uses WhatsApp only when WHATSAPP_EN is on AND a template is available', async () => {
    // Off + template → still SMS (flag gates it).
    expect(resolveChannel('WhatsApp', 'tpl_test')).toBe('sms');
    await setFlag(true);
    try {
      expect(resolveChannel('WhatsApp', 'tpl_test')).toBe('whatsapp'); // on + template → WhatsApp
    } finally {
      await setFlag(false);
    }
    // Back off → fall back to SMS again.
    expect(resolveChannel('WhatsApp', 'tpl_test')).toBe('sms');
  });
});
