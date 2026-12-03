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

describe('Reservations', () => {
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

  it('creates a reservation from a hold', async () => {
    const { roomType } = await seedBaseData();
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const dayAfter = new Date(Date.now() + 172800000).toISOString().slice(0, 10);

    const agent = await authed(server);
    const hold = await agent.post('/api/v1/holds').send({
      room_type_id: roomType.id,
      check_in_date: tomorrow,
      check_out_date: dayAfter,
    });
    expect(hold.status).toBe(201);

    const res = await agent.post('/api/v1/reservations').send({ hold_id: hold.body.data.hold.id });
    expect(res.status).toBe(201);
    expect(res.body.data.reservation.status).toBe('pending');
    expect(res.body.data.reservation.payment_status).toBe('unpaid');
    expect(res.body.data.reservation.booking_reference).toMatch(/^BKG-/);

    const holdAfter = await testPool.query('SELECT status FROM inventory_holds WHERE id = $1', [hold.body.data.hold.id]);
    expect(holdAfter.rows[0].status).toBe('converted');
  });

  it('rejects reservation for guest count over capacity', async () => {
    const { roomType } = await seedBaseData();
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const dayAfter = new Date(Date.now() + 172800000).toISOString().slice(0, 10);

    const agent = await authed(server);
    const hold = await agent.post('/api/v1/holds').send({
      room_type_id: roomType.id,
      check_in_date: tomorrow,
      check_out_date: dayAfter,
    });

    const res = await agent.post('/api/v1/reservations').send({
      hold_id: hold.body.data.hold.id,
      guest_count: 5,
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('ERR_GUEST_COUNT_EXCEEDS_CAPACITY');
  });

  it('enforces reservation ownership', async () => {
    const { roomType } = await seedBaseData();
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const dayAfter = new Date(Date.now() + 172800000).toISOString().slice(0, 10);

    const agent = await authed(server);
    const hold = await agent.post('/api/v1/holds').send({
      room_type_id: roomType.id,
      check_in_date: tomorrow,
      check_out_date: dayAfter,
    });
    const res = await agent.post('/api/v1/reservations').send({ hold_id: hold.body.data.hold.id });
    const resId = res.body.data.reservation.id;

    const { default: request } = await import('supertest');
    const other = request.agent(server);
    await seedBaseData('other@example.com');
    await other.post('/api/v1/public/auth/login').send({ email: 'other@example.com', password: 'password' });

    const forbidden = await other.get(`/api/v1/reservations/${resId}`);
    expect(forbidden.status).toBe(403);
  });

  it('lists reservations for the authenticated traveler', async () => {
    const { roomType } = await seedBaseData();
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const dayAfter = new Date(Date.now() + 172800000).toISOString().slice(0, 10);

    const agent = await authed(server);
    const hold = await agent.post('/api/v1/holds').send({
      room_type_id: roomType.id,
      check_in_date: tomorrow,
      check_out_date: dayAfter,
    });
    await agent.post('/api/v1/reservations').send({ hold_id: hold.body.data.hold.id });

    const list = await agent.get('/api/v1/reservations');
    expect(list.status).toBe(200);
    expect(list.body.data.reservations.length).toBeGreaterThan(0);
  });
});
