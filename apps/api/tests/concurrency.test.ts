import { describe, it, beforeAll, afterAll, beforeEach, expect } from 'vitest';
import http from 'http';
import { testPool, setupTestDatabase, truncateTables, seedBaseData } from './setup';
import { createApp } from '../src/app';

let app: ReturnType<typeof createApp>;
let server: http.Server | undefined;

async function authed(server: http.Server) {
  const { default: request } = await import('supertest');
  const agent = request.agent(server);
  await seedBaseData();
  await agent.post('/api/v1/public/auth/login').send({
    email: 'traveler@example.com',
    password: 'password',
  });
  return agent;
}

describe('Concurrency', () => {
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

  it('prevents overlapping holds for the same traveler under concurrent requests', async () => {
    const { roomType } = await seedBaseData();
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const dayAfter = new Date(Date.now() + 172800000).toISOString().slice(0, 10);

    const agent = await authed(server);
    const results = await Promise.all(
      Array.from({ length: 5 }).map(() =>
        agent.post('/api/v1/holds').send({
          room_type_id: roomType.id,
          check_in_date: tomorrow,
          check_out_date: dayAfter,
        })
      )
    );

    const successes = results.filter((r) => r.status === 201);
    const conflicts = results.filter((r) => r.status === 409);
    expect(successes.length).toBe(1);
    expect(conflicts.length).toBe(4);
  });

  it('prevents double booking when inventory is exhausted under concurrent requests', async () => {
    const { roomType } = await seedBaseData();
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const dayAfter = new Date(Date.now() + 172800000).toISOString().slice(0, 10);

    // 2 units total; fire 3 concurrent holds from different travelers
    const agents = await Promise.all([authed(server), authed(server), authed(server)]);

    const results = await Promise.all(
      agents.map((a) =>
        a.post('/api/v1/holds').send({
          room_type_id: roomType.id,
          check_in_date: tomorrow,
          check_out_date: dayAfter,
        })
      )
    );

    const successes = results.filter((r) => r.status === 201);
    const failures = results.filter((r) => r.status === 409);
    expect(successes.length).toBe(2);
    expect(failures.length).toBe(1);
    expect(failures[0].body.error.code).toBe('ERR_INSUFFICIENT_INVENTORY');
  });
});
