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

describe('Payments', () => {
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
    delete process.env.SIMULATE_PAYMENT_FAILURE;
  });

  async function setupReservation(agent: ReturnType<typeof import('supertest').default.agent>) {
    const { roomType } = await seedBaseData();
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const dayAfter = new Date(Date.now() + 172800000).toISOString().slice(0, 10);
    const hold = await agent.post('/api/v1/holds').send({
      room_type_id: roomType.id,
      check_in_date: tomorrow,
      check_out_date: dayAfter,
    });
    const res = await agent.post('/api/v1/reservations').send({ hold_id: hold.body.data.hold.id });
    return res.body.data.reservation;
  }

  it('confirms a reservation on successful payment', async () => {
    const agent = await authed(server);
    const reservation = await setupReservation(agent as any);

    const pay = await agent.post('/api/v1/payments').send({
      reservation_id: reservation.id,
      amount: Number(reservation.total_amount),
      currency: reservation.currency,
    });
    expect(pay.status).toBe(201);
    expect(pay.body.data.payment_status).toBe('succeeded');
    expect(pay.body.data.reservation_status).toBe('confirmed');

    const updated = await agent.get(`/api/v1/reservations/${reservation.id}`);
    expect(updated.body.data.reservation.status).toBe('confirmed');
    expect(updated.body.data.reservation.payment_status).toBe('paid');
  });

  it('rejects duplicate payment for a paid reservation', async () => {
    const agent = await authed(server);
    const reservation = await setupReservation(agent as any);
    await agent.post('/api/v1/payments').send({
      reservation_id: reservation.id,
      amount: Number(reservation.total_amount),
      currency: reservation.currency,
    });

    const dup = await agent.post('/api/v1/payments').send({
      reservation_id: reservation.id,
      amount: Number(reservation.total_amount),
      currency: reservation.currency,
    });
    expect(dup.status).toBe(400);
    expect(dup.body.error.code).toBe('ERR_ALREADY_PAID');
  });

  it('rejects amount mismatch', async () => {
    const agent = await authed(server);
    const reservation = await setupReservation(agent as any);

    const mismatch = await agent.post('/api/v1/payments').send({
      reservation_id: reservation.id,
      amount: Number(reservation.total_amount) + 100,
      currency: reservation.currency,
    });
    expect(mismatch.status).toBe(400);
    expect(mismatch.body.error.code).toBe('ERR_AMOUNT_MISMATCH');
  });

  it('payment failure must not leave a confirmed booking', async () => {
    process.env.SIMULATE_PAYMENT_FAILURE = 'true';
    const agent = await authed(server);
    const reservation = await setupReservation(agent as any);

    const pay = await agent.post('/api/v1/payments').send({
      reservation_id: reservation.id,
      amount: Number(reservation.total_amount),
      currency: reservation.currency,
    });
    expect(pay.status).toBe(201);
    expect(pay.body.data.payment_status).toBe('failed');
    expect(pay.body.data.reservation_status).toBe('pending');

    const updated = await agent.get(`/api/v1/reservations/${reservation.id}`);
    expect(updated.body.data.reservation.status).toBe('pending');
    expect(updated.body.data.reservation.payment_status).toBe('unpaid');
    delete process.env.SIMULATE_PAYMENT_FAILURE;
  });

  it('requires authentication', async () => {
    const { default: request } = await import('supertest');
    const res = await request(server).post('/api/v1/payments').send({ reservation_id: '00000000-0000-0000-0000-000000000001', amount: 10, currency: 'USD' });
    expect(res.status).toBe(401);
  });
});
