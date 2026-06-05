import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { resolveChannel } from '../utils/notify.js';
import app from '../index.js';
import { loginAdmin } from './helpers.js';

let adminToken;

const setFlag = (enabled) => request(app)
  .patch('/api/marketplace/admin/flags/WHATSAPP_EN')
  .set('Authorization', `Bearer ${adminToken}`)
  .send({ enabled });

beforeAll(async () => {
  adminToken = await loginAdmin();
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
