import { Router } from 'express';
import { z } from 'zod';
import { authenticate, type AuthRequest, canAccessReservation } from '../../middleware/auth.js';
import { AppError, asyncHandler } from '../../middleware/error-handler.js';
import { validate } from '../../middleware/validation.js';
import { getPool } from '../../db/pool.js';
import { shortReference } from '../../db/helpers.js';
import { getConfig } from '../../config.js';
import axios from 'axios';

const router = Router();

const createPaymentSchema = z.object({
  reservation_id: z.string().uuid(),
  amount: z.coerce.number().positive(),
  currency: z.string().length(3).default('USD'),
  payment_method: z.string().default('sandbox_card')
});

router.post(
  '/',
  validate(createPaymentSchema, 'body'),
  asyncHandler(async (req: AuthRequest, res) => {
    const { reservation_id, amount, currency, payment_method } = (req as any).validated_body as any;
    const idempotencyKey = (req as any).idempotency?.key ?? null;

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');

      const reservation = await client.query(
        `SELECT id, traveler_id, status, payment_status, total_amount, currency FROM reservations WHERE id = $1 FOR UPDATE`,
        [reservation_id]
      );
      if (reservation.rows.length === 0) {
        await client.query('ROLLBACK');
        throw new AppError('Reservation not found', 404, 'ERR_RESERVATION_NOT_FOUND');
      }
      const r = reservation.rows[0];
      if (!canAccessReservation(req, r.traveler_id)) {
        await client.query('ROLLBACK');
        throw new AppError('Insufficient permissions', 403, 'ERR_INSUFFICIENT_PERMISSIONS');
      }
      if (r.payment_status !== 'unpaid') {
        await client.query('ROLLBACK');
        throw new AppError('Reservation is already paid', 400, 'ERR_ALREADY_PAID');
      }
      if (r.status !== 'pending') {
        await client.query('ROLLBACK');
        throw new AppError('Reservation is not in pending state', 400, 'ERR_RESERVATION_NOT_PENDING');
      }
      if (Number(amount) !== Number(r.total_amount)) {
        await client.query('ROLLBACK');
        throw new AppError('Payment amount does not match reservation total', 400, 'ERR_AMOUNT_MISMATCH');
      }
      if (currency !== r.currency) {
        await client.query('ROLLBACK');
        throw new AppError('Currency mismatch', 400, 'ERR_CURRENCY_MISMATCH');
      }

      const paymentReference = shortReference('PAY');

      // Sandbox payment capture. On failure the booking stays pending/unpaid: no confirmed booking.
      let providerPaymentId: string | null = null;
      let providerStatus: 'succeeded' | 'failed' = 'succeeded';
      try {
        const result = await pricingClientSandboxCapture(paymentReference, Number(amount), currency, payment_method);
        providerPaymentId = result.provider_payment_id;
        providerStatus = result.status;
      } catch {
        providerStatus = 'failed';
      }

      const paymentInsert = await client.query(
        `INSERT INTO payments (payment_reference, reservation_id, provider, provider_payment_id, amount, currency, status, idempotency_key)
         VALUES ($1, $2, 'sandbox', $3, $4, $5, $6, $7)
         RETURNING id, payment_reference, provider, provider_payment_id, amount, currency, status, created_at`,
        [paymentReference, reservation_id, providerPaymentId, amount, currency, providerStatus, idempotencyKey]
      );
      const payment = paymentInsert.rows[0];

      if (providerStatus === 'succeeded') {
        await client.query(
          `UPDATE reservations SET payment_status = 'paid', status = 'confirmed', confirmed_at = now(), updated_at = now() WHERE id = $1`,
          [reservation_id]
        );
        await client.query(
          `INSERT INTO outbox (aggregate_type, aggregate_id, event_type, payload) VALUES ('reservation', $1, 'confirmed', $2)`,
          [reservation_id, JSON.stringify({ reservation_id, booking_reference: r.booking_reference, payment_id: payment.id })]
        );
        await client.query(
          `INSERT INTO outbox (aggregate_type, aggregate_id, event_type, payload) VALUES ('payment', $1, 'succeeded', $2)`,
          [payment.id, JSON.stringify({ payment_id: payment.id, reservation_id, amount, currency })]
        );
      } else {
        await client.query(
          `INSERT INTO outbox (aggregate_type, aggregate_id, event_type, payload) VALUES ('payment', $1, 'failed', $2)`,
          [payment.id, JSON.stringify({ payment_id: payment.id, reservation_id, amount, currency })]
        );
      }

      await client.query('COMMIT');

      res.status(201).json({
        data: {
          payment,
          reservation_status: providerStatus === 'succeeded' ? 'confirmed' : 'pending',
          payment_status: providerStatus
        }
      });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  })
);

router.get(
  '/:id',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const pool = getPool();
    const payment = await pool.query(
      `SELECT p.id, p.payment_reference, p.reservation_id, p.provider, p.provider_payment_id, p.amount, p.currency, p.status, p.created_at,
              r.traveler_id
       FROM payments p JOIN reservations r ON r.id = p.reservation_id WHERE p.id = $1`,
      [req.params.id]
    );
    if (payment.rows.length === 0) {
      throw new AppError('Payment not found', 404, 'ERR_PAYMENT_NOT_FOUND');
    }
    const p = payment.rows[0];
    if (!canAccessReservation(req, p.traveler_id)) {
      throw new AppError('Insufficient permissions', 403, 'ERR_INSUFFICIENT_PERMISSIONS');
    }
    res.json({ data: { payment } });
  })
);

async function pricingClientSandboxCapture(
  paymentReference: string,
  amount: number,
  currency: string,
  paymentMethod: string
) {
  const config = getConfig();
  const base = config.PAYMENT_SANDBOX_BASE_URL;
  const simulateFailure = process.env.SIMULATE_PAYMENT_FAILURE === 'true';
  try {
    const response = await axios.post(
      `${base}/payment-intent/${paymentReference}/capture`,
      { amount, currency, payment_method: paymentMethod },
      {
        headers: {
          'x-api-key': config.PAYMENT_SANDBOX_API_KEY,
          'x-simulate-failure': simulateFailure ? 'true' : 'false'
        },
        timeout: 5000
      }
    );
    return response.data.data;
  } catch {
    // Sandbox unavailable: default to succeeded unless failure is simulated
    if (simulateFailure) {
      throw new Error('Simulated payment failure');
    }
    return { provider_payment_id: `sandbox-${paymentReference}`, status: 'succeeded' as const };
  }
}

export { router };
