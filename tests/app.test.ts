import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

describe('Express HTTP Security & Routing', () => {
  const app = createApp();

  it('responds 200 on /health and /api/health', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.service).toBe('bechedaw-server');

    const apiRes = await request(app).get('/api/health');
    expect(apiRes.status).toBe(200);
  });

  it('returns 404 JSON on unknown API routes', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('rejects unauthenticated requests to protected user, seller, and admin APIs with 401', async () => {
    const routes = [
      { method: 'get' as const, path: '/api/users/me' },
      { method: 'get' as const, path: '/api/analytics/user' },
      { method: 'get' as const, path: '/api/analytics/seller' },
      { method: 'get' as const, path: '/api/analytics/admin' },
      { method: 'get' as const, path: '/api/listings/seller/mine' },
      { method: 'get' as const, path: '/api/orders/my-purchases' },
      { method: 'get' as const, path: '/api/orders/admin/all' },
    ];

    for (const r of routes) {
      const res = await request(app)[r.method](r.path);
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    }
  });

  it('rejects weak passwords on registration with 400 validation error', async () => {
    const res = await request(app).post('/api/users/register').send({
      name: 'Test User',
      email: 'weak@example.com',
      password: 'alllowercase',
      accountType: 'buy',
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});
