import { Router } from 'express';
import { z } from 'zod';
import { authenticate, type AuthRequest, canAccessReservation } from '../../middleware/auth.js';
import { AppError, asyncHandler } from '../../middleware/error-handler.js';
import { validate } from '../../middleware/validation.js';
import { getPool } from '../../db/pool.js';
import { parseDate, shortReference, toISODate } from '../../db/helpers.js';
import { pricingClient } from '../../services/pricing-client.js';

const router = Router();

const createReservationSchema = z.object({
  hold_id: z.string().uuid().optional(),
  room_type_id: z.string().uuid().optional(),
  check_in_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  check_out_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  guest_count: z.coerce.number().int().min(1).default(1),
  rate_plan_id: z.string().uuid().optional()
});

router.post(
  '/',
  validate(createReservationSchema, 'body'),
  asyncHandler(async (req: AuthRequest, res) => {
    const { hold_id, room_type_id, check_in_date, check_out_date, guest_count, rate_plan_id } =
      (req as any).validated_body as any;
    const travelerId = req.user!.sub;

    let resolvedRoomTypeId: string | null = null;
    let resolvedCheckIn: Date;
    let resolvedCheckOut: Date;

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');

      if (hold_id) {
        const hold = await client.query(
          `SELECT id, traveler_id, room_type_id, check_in_date, check_out_date, status, expires_at
           FROM inventory_holds WHERE id = $1 FOR UPDATE`,
          [hold_id]
        );
        if (hold.rows.length === 0) {
          await client.query('ROLLBACK');
          throw new AppError('Hold not found', 404, 'ERR_HOLD_NOT_FOUND');
        }
        const h = hold.rows[0];
        if (h.traveler_id !== travelerId && req.user!.role !== 'platform_administrator' && req.user!.role !== 'booking_support_agent') {
          await client.query('ROLLBACK');
          throw new AppError('Insufficient permissions', 403, 'ERR_INSUFFICIENT_PERMISSIONS');
        }
        if (h.status !== 'active') {
          await client.query('ROLLBACK');
          throw new AppError('Hold is not active', 400, 'ERR_HOLD_NOT_ACTIVE');
        }
        if (new Date(h.expires_at) < new Date()) {
          await client.query('ROLLBACK');
          throw new AppError('Hold has expired', 409, 'ERR_HOLD_EXPIRED');
        }
        resolvedRoomTypeId = h.room_type_id;
        resolvedCheckIn = new Date(h.check_in_date);
        resolvedCheckOut = new Date(h.check_out_date);
      } else {
        if (!room_type_id || !check_in_date || !check_out_date) {
          await client.query('ROLLBACK');
          throw new AppError('room_type_id, check_in_date and check_out_date are required', 400, 'ERR_MISSING_FIELDS');
        }
        resolvedCheckIn = parseDate(check_in_date, 'check_in_date');
        resolvedCheckOut = parseDate(check_out_date, 'check_out_date');
        if (resolvedCheckIn >= resolvedCheckOut) {
          await client.query('ROLLBACK');
          throw new AppError('check_out_date must be after check_in_date', 400, 'ERR_INVALID_DATE_RANGE');
        }
        resolvedRoomTypeId = room_type_id;
      }

      const roomType = await client.query(
        `SELECT id, property_id, capacity, max_occupancy FROM room_types WHERE id = $1`,
        [resolvedRoomTypeId!]
      );
      if (roomType.rows.length === 0) {
        await client.query('ROLLBACK');
        throw new AppError('Room type not found', 404, 'ERR_ROOM_TYPE_NOT_FOUND');
      }
      if (guest_count > roomType.rows[0].max_occupancy) {
        await client.query('ROLLBACK');
        throw new AppError('Guest count exceeds room capacity', 400, 'ERR_GUEST_COUNT_EXCEEDS_CAPACITY');
      }

      const nights = Math.round((resolvedCheckOut.getTime() - resolvedCheckIn.getTime()) / 86400000);

      // Re-verify and lock inventory for the stay
      const inventoryRows = await client.query(
        `SELECT id, date, available_units FROM inventory
         WHERE room_type_id = $1 AND date >= $2 AND date < $3
         ORDER BY date
         FOR UPDATE`,
        [resolvedRoomTypeId!, resolvedCheckIn, resolvedCheckOut]
      );
      if (inventoryRows.rows.length !== nights) {
        await client.query('ROLLBACK');
        throw new AppError('Inventory not fully loaded for stay dates', 409, 'ERR_INCOMPLETE_INVENTORY');
      }
      const unavailable = inventoryRows.rows.find((r) => Number(r.available_units) < 1);
      if (unavailable) {
        await client.query('ROLLBACK');
        throw new AppError('No units available for one or more dates', 409, 'ERR_INSUFFICIENT_INVENTORY');
      }

      // Pricing via FastAPI pricing service (source of truth for rate calculation)
      let totalAmount: number;
      let currency: string = 'USD';
      let priceBreakdown: unknown = null;
      try {
        const priceResult = await pricingClient.calculate({
          room_type_id: resolvedRoomTypeId!,
          check_in: toISODate(resolvedCheckIn),
          check_out: toISODate(resolvedCheckOut),
          rate_plan_id
        });
        totalAmount = Number(priceResult.total_amount);
        currency = priceResult.currency || 'USD';
        priceBreakdown = priceResult.breakdown;
      } catch {
        // Fallback to rate plan base price when pricing service is unavailable
        let rp;
        if (rate_plan_id) {
          rp = await client.query(
            'SELECT base_price, currency FROM rate_plans WHERE id = $1',
            [rate_plan_id]
          );
        } else {
          rp = await client.query(
            'SELECT base_price, currency FROM rate_plans WHERE room_type_id = $1 LIMIT 1',
            [resolvedRoomTypeId!]
          );
        }
        if (rp.rows.length > 0) {
          totalAmount = Number(rp.rows[0].base_price) * nights;
          currency = rp.rows[0].currency || 'USD';
        } else {
          totalAmount = 0;
        }
      }

      const bookingReference = shortReference('BKG');
      const insert = await client.query(
        `INSERT INTO reservations (booking_reference, traveler_id, property_id, room_type_id, check_in_date, check_out_date, guest_count, status, total_amount, currency, cancellation_policy_id, payment_status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8, $9, (SELECT cancellation_policy_id FROM rate_plans WHERE id = $10), 'unpaid')
         RETURNING id, booking_reference, traveler_id, property_id, room_type_id, check_in_date, check_out_date, guest_count, status, total_amount, currency, payment_status, created_at`,
        [bookingReference, travelerId, roomType.rows[0].property_id, resolvedRoomTypeId!, resolvedCheckIn, resolvedCheckOut, guest_count, totalAmount, currency, rate_plan_id ?? null]
      );
      const reservation = insert.rows[0];

      for (const row of inventoryRows.rows) {
        await client.query(
          `UPDATE inventory SET available_units = available_units - 1, version = version + 1, updated_at = now() WHERE id = $1`,
          [row.id]
        );
        await client.query(
          `INSERT INTO reservation_inventory_lines (reservation_id, date, units_consumed) VALUES ($1, $2, 1)`,
          [reservation.id, row.date]
        );
      }

      if (hold_id) {
        await client.query(`UPDATE inventory_holds SET status = 'converted', updated_at = now() WHERE id = $1`, [hold_id]);
      }

      await client.query(
        `INSERT INTO outbox (aggregate_type, aggregate_id, event_type, payload) VALUES ('reservation', $1, 'created', $2)`,
        [reservation.id, JSON.stringify({ reservation_id: reservation.id, booking_reference: reservation.booking_reference, travelerId })]
      );

      await client.query('COMMIT');

      res.status(201).json({
        data: {
          reservation: {
            ...reservation,
            nights,
            price_breakdown: priceBreakdown
          }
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
  '/',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const pool = getPool();
    const isStaff = req.user!.role === 'platform_administrator' || req.user!.role === 'booking_support_agent';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const offset = (page - 1) * limit;
    const countParams: unknown[] = [];
    let countWhere = '';
    if (!isStaff) {
      countWhere = 'WHERE traveler_id = $1';
      countParams.push(req.user!.sub);
    }
    const countResult = await pool.query(
      `SELECT count(*) FROM reservations ${countWhere}`,
      countParams
    );
    const total = Number(countResult.rows[0].count);
    const mainParams: unknown[] = [limit, offset];
    let mainWhere = '';
    if (!isStaff) {
      mainWhere = 'WHERE traveler_id = $3';
      mainParams.push(req.user!.sub);
    }
    const reservations = await pool.query(
      `SELECT id, booking_reference, property_id, room_type_id, check_in_date, check_out_date, guest_count,
              status, total_amount, currency, payment_status, confirmed_at, cancelled_at, created_at
       FROM reservations ${mainWhere}
       ORDER BY created_at DESC
       LIMIT $1 OFFSET $2`,
      mainParams
    );
    res.json({
      data: { reservations: reservations.rows },
      pagination: { page, limit, total, total_pages: Math.ceil(total / limit) }
    });
  })
);

router.get(
  '/:id',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const pool = getPool();
    const reservation = await pool.query(
      `SELECT id, booking_reference, traveler_id, property_id, room_type_id, check_in_date, check_out_date,
              guest_count, status, total_amount, currency, payment_status, confirmed_at, cancelled_at, created_at
       FROM reservations WHERE id = $1`,
      [req.params.id]
    );
    if (reservation.rows.length === 0) {
      throw new AppError('Reservation not found', 404, 'ERR_RESERVATION_NOT_FOUND');
    }
    const r = reservation.rows[0];
    if (!canAccessReservation(req, r.traveler_id)) {
      throw new AppError('Insufficient permissions', 403, 'ERR_INSUFFICIENT_PERMISSIONS');
    }
    const lines = await pool.query('SELECT date, units_consumed FROM reservation_inventory_lines WHERE reservation_id = $1 ORDER BY date', [r.id]);
    const guests = await pool.query('SELECT id, first_name, last_name, email, is_primary FROM guests WHERE reservation_id = $1', [r.id]);
    const payments = await pool.query('SELECT id, payment_reference, provider, amount, currency, status, created_at FROM payments WHERE reservation_id = $1 ORDER BY created_at DESC', [r.id]);
    res.json({ data: { reservation: r, lines: lines.rows, guests: guests.rows, payments: payments.rows } });
  })
);

export { router };
