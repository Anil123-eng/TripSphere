import { describe, it, beforeAll, afterAll, expect } from 'vitest';
import http from 'http';
import { testPool, setupTestDatabase, truncateTables, seedBaseData } from './setup';
import { createApp } from '../src/app';

let app: ReturnType<typeof createApp>;
let server: http.Server | undefined;

describe('Auth', () => {
  beforeAll(async () => {
    await setupTestDatabase();
    app = createApp();
    server = app.listen(0);
  });

  afterAll(async () => {
    if (server) { await new Promise<void>((resolve) => server.close(resolve)); }
    await testPool.end();
  });

  beforeEach(async () => {
    await truncateTables();
  });

  it('registers a traveler, logs in, refreshes, and logs out', async () => {
    const agent = (await import('supertest')).default.agent(server);

    await seedBaseData();

    const reg = await agent.post('/api/v1/public/auth/register').send({
      email: 'newtraveler@example.com',
      password: 'secret1234',
      first_name: 'New',
      last_name: 'Traveler',
    });
    expect(reg.status).toBe(201);

    const dup = await agent.post('/api/v1/public/auth/register').send({
      email: 'newtraveler@example.com',
      password: 'secret1234',
    });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('ERR_EMAIL_EXISTS');

    const login = await agent.post('/api/v1/public/auth/login').send({
      email: 'newtraveler@example.com',
      password: 'wrong',
    });
    expect(login.status).toBe(401);

    const ok = await agent.post('/api/v1/public/auth/login').send({
      email: 'newtraveler@example.com',
      password: 'secret1234',
    });
    expect(ok.status).toBe(200);
    expect(ok.body.data.user.email).toBe('newtraveler@example.com');

    const refresh = await agent.post('/api/v1/public/auth/refresh');
    expect(refresh.status).toBe(200);

    const me = await agent.get('/api/v1/auth/me');
    expect(me.status).toBe(200);

    const logout = await agent.post('/api/v1/auth/logout');
    expect(logout.status).toBe(200);
  });
});
