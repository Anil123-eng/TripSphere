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

describe('Cancellations', () => {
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

  async function setup(agent: ReturnType<typeof import('supertest').default.agent>) {
    const { roomType } = await seedBaseData();
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const dayAfter = new Date(Date.now() + 172800000).toISOString().slice(0, 10);
    const hold = await agent.post('/api/v1/holds').send({
      room_type_id: roomType.id,
      check_in_date: tomorrow,
      check_out_date: dayAfter,
    });
    const res = await agent.post('/api/v1/reservations').send({ hold_id: hold.body.data.hold.id });
    await agent.post('/api/v1/payments').send({
      reservation_id: res.body.data.reservation.id,
      amount: Number(res.body.data.reservation.total_amount),
      currency: res.body.data.reservation.currency,
    });
    return { reservation: res.body.data.reservation, checkInDate: tomorrow };
  }

  it('cancels a confirmed reservation and releases inventory', async () => {
    const agent = await authed(server);
    const { reservation, checkInDate } = await setup(agent as any);

    const before = await testPool.query(
      'SELECT available_units FROM inventory WHERE room_type_id = $1 AND date = $2',
      [(await testPool.query('SELECT room_type_id FROM reservations WHERE id = $1', [reservation.id])).rows[0].room_type_id,
       checkInDate]
    );

    const cancel = await agent.post('/api/v1/cancellations').send({ reservation_id: reservation.id });
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.status).toBe('cancelled');

    const updated = await agent.get(`/api/v1/reservations/${reservation.id}`);
    expect(updated.body.data.reservation.status).toBe('cancelled');

    const after = await testPool.query(
      'SELECT available_units FROM inventory WHERE room_type_id = $1 AND date = $2',
      [before.rows[0]?.room_type_id ?? (await testPool.query('SELECT room_type_id FROM reservations WHERE id = $1', [reservation.id])).rows[0].room_type_id,
       checkInDate]
    );
    expect(Number(after.rows[0].available_units)).toBe(Number(before.rows[0].available_units) + 1);
  });

  it('refuses to cancel an already cancelled reservation', async () => {
    const agent = await authed(server);
    const { reservation } = await setup(agent as any);
    await agent.post('/api/v1/cancellations').send({ reservation_id: reservation.id });

    const dup = await agent.post('/api/v1/cancellations').send({ reservation_id: reservation.id });
    expect(dup.status).toBe(400);
    expect(dup.body.error.code).toBe('ERR_ALREADY_CANCELLED');
  });

  it('enforces cancellation ownership', async () => {
    const agent = await authed(server);
    const { reservation } = await setup(agent as any);

    const { default: request } = await import('supertest');
    const other = request.agent(server);
    await seedBaseData('other@example.com');
    await other.post('/api/v1/public/auth/login').send({ email: 'other@example.com', password: 'password' });

    const forbidden = await other.post('/api/v1/cancellations').send({ reservation_id: reservation.id });
    expect(forbidden.status).toBe(403);
  });
});
