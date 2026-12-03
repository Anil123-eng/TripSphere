import { Router } from 'express';
import { z } from 'zod';
import { authenticate, type AuthRequest } from '../../middleware/auth.js';
import { AppError, asyncHandler } from '../../middleware/error-handler.js';
import { validate } from '../../middleware/validation.js';
import { getPool } from '../../db/pool.js';
import { parseDate, shortReference } from '../../db/helpers.js';

const router = Router();

const createHoldSchema = z.object({
  room_type_id: z.string().uuid(),
  check_in_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  check_out_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
});

router.post(
  '/',
  validate(createHoldSchema, 'body'),
  asyncHandler(async (req: AuthRequest, res) => {
    const { room_type_id, check_in_date, check_out_date } = (req as any).validated_body as any;
    const travelerId = req.user!.sub;
    const idempotencyKey = (req as any).idempotency?.key ?? null;
    const checkIn = parseDate(check_in_date, 'check_in_date');
    const checkOut = parseDate(check_out_date, 'check_out_date');
    if (checkIn >= checkOut) {
      throw new AppError('check_out_date must be after check_in_date', 400, 'ERR_INVALID_DATE_RANGE');
    }
    const holdReference = shortReference('HOLD');

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');

      // Prevent overlapping active holds for the same traveler + room type + dates
      const overlap = await client.query(
        `SELECT id FROM inventory_holds
         WHERE traveler_id = $1 AND room_type_id = $2 AND status = 'active'
         AND check_in_date < $4 AND check_out_date > $3
         FOR UPDATE`,
        [travelerId, room_type_id, checkIn, checkOut]
      );
      if (overlap.rows.length > 0) {
        await client.query('ROLLBACK');
        throw new AppError('You already have an active hold for these dates', 409, 'ERR_HOLD_OVERLAP');
      }

      // Lock inventory rows for the entire stay (prevents double booking)
      const inventoryRows = await client.query(
        `SELECT id, room_type_id, date, total_units, available_units, version
         FROM inventory
         WHERE room_type_id = $1 AND date >= $2 AND date < $3
         ORDER BY date
         FOR UPDATE`,
        [room_type_id, checkIn, checkOut]
      );

      if (inventoryRows.rows.length === 0) {
        await client.query('ROLLBACK');
        throw new AppError('No inventory found for room type', 404, 'ERR_NO_INVENTORY');
      }

      // Each date needs at least 1 unit available
      const unavailable = inventoryRows.rows.find((r) => Number(r.available_units) < 1);
      if (unavailable) {
        await client.query('ROLLBACK');
        throw new AppError(
          `No units available on ${new Date(unavailable.date).toISOString().slice(0, 10)}`,
          409,
          'ERR_INSUFFICIENT_INVENTORY'
        );
      }

      const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30-minute hold TTL

      const holdInsert = await client.query(
        `INSERT INTO inventory_holds (hold_reference, traveler_id, room_type_id, check_in_date, check_out_date, status, expires_at, idempotency_key)
         VALUES ($1, $2, $3, $4, $5, 'active', $6, $7)
         RETURNING id, hold_reference, traveler_id, room_type_id, check_in_date, check_out_date, status, expires_at`,
        [holdReference, travelerId, room_type_id, checkIn, checkOut, expiresAt, idempotencyKey]
      );
      const holdId = holdInsert.rows[0].id;

      for (const row of inventoryRows.rows) {
        await client.query(
          `UPDATE inventory SET available_units = available_units - 1, version = version + 1, updated_at = now()
           WHERE id = $1`,
          [row.id]
        );
        await client.query(
          `INSERT INTO hold_inventory_lines (hold_id, date, units_locked) VALUES ($1, $2, 1)`,
          [holdId, row.date]
        );
      }

      await client.query('COMMIT');

      res.status(201).json({
        data: {
          hold: {
            id: holdInsert.rows[0].id,
            hold_reference: holdInsert.rows[0].hold_reference,
            status: holdInsert.rows[0].status,
            expires_at: holdInsert.rows[0].expires_at,
            check_in_date,
            check_out_date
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
  '/:id',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const pool = getPool();
    const hold = await pool.query(
      `SELECT id, hold_reference, traveler_id, room_type_id, check_in_date, check_out_date, status, expires_at, created_at
       FROM inventory_holds WHERE id = $1`,
      [req.params.id]
    );
    if (hold.rows.length === 0) {
      throw new AppError('Hold not found', 404, 'ERR_HOLD_NOT_FOUND');
    }
    if (req.user!.role !== 'platform_administrator' && req.user!.role !== 'booking_support_agent' && req.user!.sub !== hold.rows[0].traveler_id) {
      throw new AppError('Insufficient permissions', 403, 'ERR_INSUFFICIENT_PERMISSIONS');
    }
    const lines = await pool.query(
      `SELECT date, units_locked FROM hold_inventory_lines WHERE hold_id = $1 ORDER BY date`,
      [req.params.id]
    );
    res.json({ data: { hold: hold.rows[0], lines: lines.rows } });
  })
);

router.get(
  '/',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const pool = getPool();
    let query = `SELECT id, hold_reference, room_type_id, check_in_date, check_out_date, status, expires_at, created_at
                 FROM inventory_holds WHERE traveler_id = $1`;
    const params: unknown[] = [req.user!.sub];
    if (req.query.status) {
      query += ` AND status = $${params.length + 1}`;
      params.push(req.query.status);
    }
    query += ` ORDER BY created_at DESC`;
    const holds = await pool.query(query, params);
    res.json({ data: { holds: holds.rows } });
  })
);

router.delete(
  '/:id',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const hold = await client.query(
        `SELECT id, traveler_id, status, expires_at FROM inventory_holds WHERE id = $1 FOR UPDATE`,
        [req.params.id]
      );
      if (hold.rows.length === 0) {
        await client.query('ROLLBACK');
        throw new AppError('Hold not found', 404, 'ERR_HOLD_NOT_FOUND');
      }
      const h = hold.rows[0];
      if (req.user!.role !== 'platform_administrator' && req.user!.role !== 'booking_support_agent' && req.user!.sub !== h.traveler_id) {
        await client.query('ROLLBACK');
        throw new AppError('Insufficient permissions', 403, 'ERR_INSUFFICIENT_PERMISSIONS');
      }
      if (h.status !== 'active') {
        await client.query('ROLLBACK');
        throw new AppError('Hold is not active', 400, 'ERR_HOLD_NOT_ACTIVE');
      }

      const lines = await client.query('SELECT date, units_locked FROM hold_inventory_lines WHERE hold_id = $1', [h.id]);
      for (const line of lines.rows) {
        await client.query(
          `UPDATE inventory SET available_units = available_units + $1, updated_at = now() WHERE room_type_id = (SELECT room_type_id FROM inventory_holds WHERE id = $2) AND date = $3`,
          [line.units_locked, h.id, line.date]
        );
      }

      await client.query(`UPDATE inventory_holds SET status = 'released', updated_at = now() WHERE id = $1`, [h.id]);
      await client.query('COMMIT');
      res.json({ data: { hold_id: h.id, status: 'released' } });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  })
);

router.post(
  '/expire',
  authenticate,
  asyncHandler(async (_req: AuthRequest, res) => {
    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const expired = await client.query(
        `SELECT id, traveler_id, room_type_id FROM inventory_holds
         WHERE status = 'active' AND expires_at < now()
         FOR UPDATE SKIP LOCKED`
      );
      let released = 0;
      for (const hold of expired.rows) {
        const lines = await client.query(
          'SELECT date, units_locked FROM hold_inventory_lines WHERE hold_id = $1',
          [hold.id]
        );
        for (const line of lines.rows) {
          await client.query(
            `UPDATE inventory SET available_units = available_units + $1, updated_at = now()
             WHERE room_type_id = $2 AND date = $3`,
            [line.units_locked, hold.room_type_id, line.date]
          );
        }
        await client.query(
          `UPDATE inventory_holds SET status = 'released', updated_at = now() WHERE id = $1`,
          [hold.id]
        );
        released += 1;
      }
      await client.query('COMMIT');
      res.json({ data: { expired_holds: expired.rows.length, inventory_released: released } });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  })
);

export { router };
