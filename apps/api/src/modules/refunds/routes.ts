import { Router } from 'express';
import { z } from 'zod';
import { authenticate, type AuthRequest, canAccessReservation } from '../../middleware/auth.js';
import { AppError, asyncHandler } from '../../middleware/error-handler.js';
import { validate } from '../../middleware/validation.js';
import { getPool } from '../../db/pool.js';
import { shortReference } from '../../db/helpers.js';

const router = Router();

const refundSchema = z.object({
  payment_id: z.string().uuid(),
  amount: z.coerce.number().positive().optional(),
  reason: z.string().max(200).optional()
});

router.post(
  '/',
  validate(refundSchema, 'body'),
  asyncHandler(async (req: AuthRequest, res) => {
    const { payment_id, amount, reason } = (req as any).validated_body as any;
    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');

      const payment = await client.query(
        `SELECT p.id, p.payment_reference, p.reservation_id, p.amount, p.currency, p.status, r.traveler_id
         FROM payments p JOIN reservations r ON r.id = p.reservation_id WHERE p.id = $1 FOR UPDATE`,
        [payment_id]
      );
      if (payment.rows.length === 0) {
        await client.query('ROLLBACK');
        throw new AppError('Payment not found', 404, 'ERR_PAYMENT_NOT_FOUND');
      }
      const p = payment.rows[0];
      if (!canAccessReservation(req, p.traveler_id) && req.user!.role !== 'platform_administrator') {
        await client.query('ROLLBACK');
        throw new AppError('Insufficient permissions', 403, 'ERR_INSUFFICIENT_PERMISSIONS');
      }
      if (p.status !== 'succeeded') {
        await client.query('ROLLBACK');
        throw new AppError('Only succeeded payments can be refunded', 400, 'ERR_PAYMENT_NOT_SUCCEEDED');
      }

      const alreadyRefunded = await client.query(
        `SELECT coalesce(sum(amount), 0)::numeric AS total FROM refunds WHERE payment_id = $1 AND status = 'succeeded'`,
        [payment_id]
      );
      const refundable = Number(p.amount) - Number(alreadyRefunded.rows[0].total);
      const refundAmount = amount ?? refundable;
      if (refundAmount <= 0) {
        await client.query('ROLLBACK');
        throw new AppError('No refundable amount remaining', 400, 'ERR_NO_REFUNDABLE_AMOUNT');
      }
      if (refundAmount > refundable) {
        await client.query('ROLLBACK');
        throw new AppError('Refund amount exceeds refundable balance', 400, 'ERR_REFUND_EXCEEDS_BALANCE');
      }

      const refundReference = shortReference('RFD');
      const refundInsert = await client.query(
        `INSERT INTO refunds (refund_reference, payment_id, amount, currency, reason, status, idempotency_key)
         VALUES ($1, $2, $3, $4, $5, 'succeeded', $6)
         RETURNING id, refund_reference, amount, currency, status, created_at`,
        [refundReference, payment_id, refundAmount, p.currency, reason ?? null, null]
      );
      const refund = refundInsert.rows[0];

      const totalRefunded = Number(alreadyRefunded.rows[0].total) + refundAmount;
      const newStatus = totalRefunded >= Number(p.amount) ? 'refunded' : 'partially_refunded';
      await client.query(`UPDATE payments SET status = $1, updated_at = now() WHERE id = $2`, [newStatus, payment_id]);

      await client.query(
        `INSERT INTO outbox (aggregate_type, aggregate_id, event_type, payload) VALUES ('payment', $1, 'refunded', $2)`,
        [payment_id, JSON.stringify({ payment_id, refund_id: refund.id, amount: refundAmount, currency: p.currency })]
      );

      await client.query('COMMIT');

      res.status(201).json({
        data: { refund, payment_status: newStatus }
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
    const refund = await pool.query(
      `SELECT rf.id, rf.refund_reference, rf.payment_id, rf.amount, rf.currency, rf.reason, rf.status, rf.created_at,
              p.reservation_id, r.traveler_id
       FROM refunds rf JOIN payments p ON p.id = rf.payment_id JOIN reservations r ON r.id = p.reservation_id
       WHERE rf.id = $1`,
      [req.params.id]
    );
    if (refund.rows.length === 0) {
      throw new AppError('Refund not found', 404, 'ERR_REFUND_NOT_FOUND');
    }
    const r = refund.rows[0];
    if (!canAccessReservation(req, r.traveler_id)) {
      throw new AppError('Insufficient permissions', 403, 'ERR_INSUFFICIENT_PERMISSIONS');
    }
    res.json({ data: { refund } });
  })
);

export { router };
