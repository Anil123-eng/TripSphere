import { Router } from 'express';
import { z } from 'zod';
import { type AuthRequest, canAccessReservation } from '../../middleware/auth.js';
import { AppError, asyncHandler } from '../../middleware/error-handler.js';
import { validate } from '../../middleware/validation.js';
import { getPool } from '../../db/pool.js';
import { shortReference } from '../../db/helpers.js';

const router = Router();

const cancelSchema = z.object({
  reservation_id: z.string().uuid()
});

router.post(
  '/',
  validate(cancelSchema, 'body'),
  asyncHandler(async (req: AuthRequest, res) => {
    const { reservation_id } = (req as any).validated_body as any;
    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');

      const reservation = await client.query(
        `SELECT r.id, r.booking_reference, r.traveler_id, r.status, r.payment_status, r.total_amount, r.currency,
              r.cancellation_policy_id, r.check_in_date
           FROM reservations r WHERE r.id = $1 FOR UPDATE`,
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
      if (r.status === 'cancelled') {
        await client.query('ROLLBACK');
        throw new AppError('Reservation already cancelled', 400, 'ERR_ALREADY_CANCELLED');
      }
      if (r.status !== 'pending' && r.status !== 'confirmed') {
        await client.query('ROLLBACK');
        throw new AppError('Reservation cannot be cancelled', 400, 'ERR_NOT_CANCELLABLE');
      }

      // Cancellation policy evaluation
      let percentFee = 0;
      let freeUntilDays = 0;
      if (r.cancellation_policy_id) {
        const policy = await client.query('SELECT rules FROM cancellation_policies WHERE id = $1', [r.cancellation_policy_id]);
        if (policy.rows.length > 0) {
          const rules = policy.rows[0].rules;
          freeUntilDays = Number(rules.free_until_days_before) || 0;
          percentFee = Number(rules.percent_fee) || 0;
        }
      }

      const checkIn = new Date(r.check_in_date);
      const now = new Date();
      const daysBefore = Math.ceil((checkIn.getTime() - now.getTime()) / 86400000);
      const feeApplies = daysBefore < freeUntilDays;
      const feeAmount = feeApplies ? Math.round((Number(r.total_amount) * percentFee) / 100) : 0;
      const refundAmount = feeApplies ? Number(r.total_amount) - feeAmount : Number(r.total_amount);

      // Release inventory lines back to available pool
      const lines = await client.query('SELECT date, units_consumed FROM reservation_inventory_lines WHERE reservation_id = $1', [r.id]);
      const roomType = await client.query('SELECT room_type_id FROM reservations WHERE id = $1', [r.id]);
      for (const line of lines.rows) {
        await client.query(
          `UPDATE inventory SET available_units = available_units + $1, updated_at = now()
           WHERE room_type_id = $2 AND date = $3`,
          [line.units_consumed, roomType.rows[0].room_type_id, line.date]
        );
      }

      await client.query(
        `UPDATE reservations SET status = 'cancelled', cancelled_at = now(), updated_at = now() WHERE id = $1`,
        [r.id]
      );

      let refund = null;
      if (r.payment_status === 'paid' && refundAmount > 0) {
        const refundReference = shortReference('RFD');
        const refundInsert = await client.query(
          `INSERT INTO refunds (refund_reference, payment_id, amount, currency, reason, status, idempotency_key)
           VALUES ($1, (SELECT id FROM payments WHERE reservation_id = $2 AND status = 'succeeded' ORDER BY created_at DESC LIMIT 1), $3, $4, $5, 'succeeded', $6)
           RETURNING id, refund_reference, amount, currency, status, created_at`,
          [refundReference, r.id, refundAmount, r.currency, feeApplies ? 'Cancellation fee applied' : 'Full refund', null]
        );
        refund = refundInsert.rows[0];
        await client.query(
          `UPDATE reservations SET payment_status = 'refunded' WHERE id = $1`,
          [r.id]
        );
      } else if (r.payment_status === 'paid' && feeAmount > 0 && refundAmount === 0) {
        await client.query(`UPDATE reservations SET payment_status = 'partially_refunded' WHERE id = $1`, [r.id]);
      }

      await client.query(
        `INSERT INTO outbox (aggregate_type, aggregate_id, event_type, payload) VALUES ('reservation', $1, 'cancelled', $2)`,
        [r.id, JSON.stringify({ reservation_id: r.id, booking_reference: r.booking_reference, fee_applies: feeApplies, fee_amount: feeAmount, refund_amount: refundAmount })]
      );

      await client.query('COMMIT');

      res.json({
        data: {
          reservation_id: r.id,
          status: 'cancelled',
          cancelled_at: new Date().toISOString(),
          cancellation_policy: { free_until_days_before: freeUntilDays, percent_fee: percentFee, fee_applies: feeApplies, fee_amount: feeAmount },
          refund,
          inventory_released: lines.rows.length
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

export { router };
