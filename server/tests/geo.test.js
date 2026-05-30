import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { clientIp, isPublicIp, resolveCity, DEFAULT_CITY } from '../helpers/geo.js';

let app;
beforeAll(async () => {
  ({ default: app } = await import('../index.js'));
});

describe('IP-geo', () => {
  it('GET /geo/location degrades to the default city when no db is configured', async () => {
    const r = await request(app).get('/api/marketplace/geo/location');
    expect(r.status).toBe(200);
    expect(r.body.data.city).toBe(DEFAULT_CITY);
    expect(r.body.data.source).toBe('default');
    expect(r.body.data.detected).toBeNull();
  });

  it('is public — no auth required', async () => {
    const r = await request(app).get('/api/marketplace/geo/location');
    expect(r.status).toBe(200);
    expect(r.body.success).toBe(true);
  });

  it('isPublicIp rejects private / loopback / link-local ranges', () => {
    expect(isPublicIp('127.0.0.1')).toBe(false);
    expect(isPublicIp('10.1.2.3')).toBe(false);
    expect(isPublicIp('192.168.0.5')).toBe(false);
    expect(isPublicIp('172.16.0.1')).toBe(false);
    expect(isPublicIp('::1')).toBe(false);
    expect(isPublicIp('')).toBe(false);
    expect(isPublicIp('8.8.8.8')).toBe(true);
    expect(isPublicIp('49.207.1.1')).toBe(true);
  });

  it('clientIp prefers the first X-Forwarded-For hop', () => {
    expect(clientIp({ headers: { 'x-forwarded-for': '49.207.1.1, 10.0.0.1' }, ip: '10.0.0.1' })).toBe('49.207.1.1');
    expect(clientIp({ headers: {}, ip: '8.8.8.8' })).toBe('8.8.8.8');
  });

  it('resolveCity returns null without a configured db', async () => {
    expect(await resolveCity('8.8.8.8')).toBeNull();
  });
});
