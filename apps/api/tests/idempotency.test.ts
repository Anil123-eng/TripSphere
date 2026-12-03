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

describe('Idempotency', () => {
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

  it('replays cached response for repeated idempotent hold creation', async () => {
    const { roomType } = await seedBaseData();
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const dayAfter = new Date(Date.now() + 172800000).toISOString().slice(0, 10);
    const idempotencyKey = 'idem-test-hold-1';

    const agent = await authed(server);

    const first = await agent
      .post('/api/v1/holds')
      .set('Idempotency-Key', idempotencyKey)
      .send({ room_type_id: roomType.id, check_in_date: tomorrow, check_out_date: dayAfter });
    expect(first.status).toBe(201);

    const second = await agent
      .post('/api/v1/holds')
      .set('Idempotency-Key', idempotencyKey)
      .send({ room_type_id: roomType.id, check_in_date: tomorrow, check_out_date: dayAfter });
    expect(second.status).toBe(201);
    expect(second.headers['x-idempotency-replayed']).toBe('true');

    const holds = await testPool.query('SELECT id FROM inventory_holds WHERE idempotency_key = $1', [idempotencyKey]);
    expect(holds.rows.length).toBe(1);
  });
});
