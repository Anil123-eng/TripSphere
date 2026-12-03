import { describe, it, beforeAll, afterAll, beforeEach, expect } from 'vitest';
import http from 'http';
import { testPool, setupTestDatabase, truncateTables, seedBaseData, seedOtherTraveler } from './setup';
import { createApp } from '../src/app';

let app: ReturnType<typeof createApp>;
let server: http.Server | undefined;

async function travelerAgent(server: http.Server) {
  const { default: request } = await import('supertest');
  const agent = request.agent(server);
  await seedBaseData();
  await agent.post('/api/v1/public/auth/login').send({
    email: 'traveler@example.com',
    password: 'password',
  });
  return agent;
}

describe('Holds', () => {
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

  it('creates a hold and decrements inventory', async () => {
    const { roomType } = await seedBaseData();
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const dayAfter = new Date(Date.now() + 172800000).toISOString().slice(0, 10);

    const agent = await travelerAgent(server);
    const res = await agent.post('/api/v1/holds').send({
      room_type_id: roomType.id,
      check_in_date: tomorrow,
      check_out_date: dayAfter,
    });
    expect(res.status).toBe(201);
    expect(res.body.data.hold.status).toBe('active');
    expect(res.body.data.hold.hold_reference).toMatch(/^HOLD-/);

    const inventory = await testPool.query(
      'SELECT available_units FROM inventory WHERE room_type_id = $1 AND date = $2',
      [roomType.id, tomorrow]
    );
    expect(Number(inventory.rows[0].available_units)).toBe(1);
  });

  it('rejects overlapping hold for the same traveler', async () => {
    const { roomType } = await seedBaseData();
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const dayAfter = new Date(Date.now() + 172800000).toISOString().slice(0, 10);

    const agent = await travelerAgent(server);
    const first = await agent.post('/api/v1/holds').send({
      room_type_id: roomType.id,
      check_in_date: tomorrow,
      check_out_date: dayAfter,
    });
    expect(first.status).toBe(201);

    const second = await agent.post('/api/v1/holds').send({
      room_type_id: roomType.id,
      check_in_date: tomorrow,
      check_out_date: dayAfter,
    });
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('ERR_HOLD_OVERLAP');
  });

  it('rejects hold when inventory is exhausted', async () => {
    const { roomType } = await seedBaseData();
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const dayAfter = new Date(Date.now() + 172800000).toISOString().slice(0, 10);

    const agent1 = await travelerAgent(server);
    await agent1.post('/api/v1/holds').send({
      room_type_id: roomType.id,
      check_in_date: tomorrow,
      check_out_date: dayAfter,
    });

    await seedOtherTraveler('other@example.com');
    const { default: request } = await import('supertest');
    const agent2 = request.agent(server);
    await agent2.post('/api/v1/public/auth/login').send({
      email: 'other@example.com',
      password: 'password',
    });
    await agent2.post('/api/v1/holds').send({
      room_type_id: roomType.id,
      check_in_date: tomorrow,
      check_out_date: dayAfter,
    });

    await seedOtherTraveler('third@example.com');
    const agent3 = request.agent(server);
    await agent3.post('/api/v1/public/auth/login').send({
      email: 'third@example.com',
      password: 'password',
    });
    const res = await agent3.post('/api/v1/holds').send({
      room_type_id: roomType.id,
      check_in_date: tomorrow,
      check_out_date: dayAfter,
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ERR_INSUFFICIENT_INVENTORY');
  });

  it('requires authentication', async () => {
    const { default: request } = await import('supertest');
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const dayAfter = new Date(Date.now() + 172800000).toISOString().slice(0, 10);
    const res = await request(server).post('/api/v1/holds').send({
      room_type_id: '00000000-0000-0000-0000-000000000001',
      check_in_date: tomorrow,
      check_out_date: dayAfter,
    });
    expect(res.status).toBe(401);
  });

  it('releases a hold and restores inventory', async () => {
    const { roomType } = await seedBaseData();
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const dayAfter = new Date(Date.now() + 172800000).toISOString().slice(0, 10);

    const agent = await travelerAgent(server);
    const created = await agent.post('/api/v1/holds').send({
      room_type_id: roomType.id,
      check_in_date: tomorrow,
      check_out_date: dayAfter,
    });
    const holdId = created.body.data.hold.id;

    const released = await agent.delete(`/api/v1/holds/${holdId}`);
    expect(released.status).toBe(200);
    expect(released.body.data.status).toBe('released');

    const inventory = await testPool.query(
      'SELECT available_units FROM inventory WHERE room_type_id = $1 AND date = $2',
      [roomType.id, tomorrow]
    );
    expect(Number(inventory.rows[0].available_units)).toBe(2);
  });

  it('expired holds release inventory back to available pool', async () => {
    const { roomType } = await seedBaseData();
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const dayAfter = new Date(Date.now() + 172800000).toISOString().slice(0, 10);

    const agent = await travelerAgent(server);
    const created = await agent.post('/api/v1/holds').send({
      room_type_id: roomType.id,
      check_in_date: tomorrow,
      check_out_date: dayAfter,
    });
    const holdId = created.body.data.hold.id;

    // Manually expire the hold by setting expires_at to the past
    await testPool.query(
      `UPDATE inventory_holds SET expires_at = $1 WHERE id = $2`,
      [new Date(Date.now() - 86400000).toISOString(), holdId]
    );

    const before = await testPool.query(
      'SELECT available_units FROM inventory WHERE room_type_id = $1 AND date = $2',
      [roomType.id, tomorrow]
    );
    expect(Number(before.rows[0].available_units)).toBe(1);

    const expired = await agent.post('/api/v1/holds/expire');
    expect(expired.status).toBe(200);
    expect(expired.body.data.expired_holds).toBe(1);

    const after = await testPool.query(
      'SELECT available_units FROM inventory WHERE room_type_id = $1 AND date = $2',
      [roomType.id, tomorrow]
    );
    expect(Number(after.rows[0].available_units)).toBe(2);

    const holdStatus = await testPool.query(
      'SELECT status FROM inventory_holds WHERE id = $1',
      [holdId]
    );
    expect(holdStatus.rows[0].status).toBe('released');
  });
});
