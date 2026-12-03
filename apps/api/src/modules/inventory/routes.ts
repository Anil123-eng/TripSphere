import { Router } from 'express';
import { z } from 'zod';
import { authenticate, type AuthRequest } from '../../middleware/auth.js';
import { AppError, asyncHandler } from '../../middleware/error-handler.js';
import { validate } from '../../middleware/validation.js';
import { getPool } from '../../db/pool.js';
import { parseDate } from '../../db/helpers.js';

const router = Router();

const availabilityQuerySchema = z.object({
  room_type_id: z.string().uuid(),
  check_in: z.string().datetime({ offset: true }).optional(),
  check_in_date: z.string().optional(),
  check_out_date: z.string().optional()
});

router.get(
  '/availability',
  authenticate,
  validate(availabilityQuerySchema, 'query'),
  asyncHandler(async (req: AuthRequest, res) => {
    const { room_type_id, check_in_date, check_out_date } = (req as any).validated_query as any;
    const checkIn = parseDate(check_in_date, 'check_in_date');
    const checkOut = parseDate(check_out_date, 'check_out_date');
    if (checkIn >= checkOut) {
      throw new AppError('check_out_date must be after check_in_date', 400, 'ERR_INVALID_DATE_RANGE');
    }

    const pool = getPool();
    const roomType = await pool.query('SELECT id, total_units FROM room_types WHERE id = $1', [room_type_id]);
    if (roomType.rows.length === 0) {
      throw new AppError('Room type not found', 404, 'ERR_ROOM_TYPE_NOT_FOUND');
    }
    const totalUnits = roomType.rows[0].total_units;

    const client = await pool.connect();
    try {
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      // Lock inventory rows for the date range to prevent concurrent double-booking
      const rows = await client.query(
        `SELECT id, room_type_id, date, total_units, available_units, version
         FROM inventory
         WHERE room_type_id = $1 AND date >= $2 AND date < $3
         ORDER BY date
         FOR UPDATE`,
        [room_type_id, checkIn, checkOut]
      );

      const dates = rows.rows.map((r: any) => ({
        date: r.date,
        total_units: r.total_units,
        available_units: r.available_units,
        version: r.version,
        bookable: r.available_units > 0
      }));

      const allAvailable = dates.every((d) => d.bookable);
      const minAvailable = Math.min(...dates.map((d) => d.available_units));

      await client.query('COMMIT');

      res.json({
        data: {
          room_type_id,
          check_in: checkIn.toISOString().slice(0, 10),
          check_out: checkOut.toISOString().slice(0, 10),
          total_units: totalUnits,
          available: allAvailable,
          max_units: minAvailable,
          dates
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
  '/:roomTypeId/calendar',
  authenticate,
  asyncHandler(async (req, res) => {
    const { roomTypeId } = req.params;
    const { start_date, end_date } = req.query as any;
    const pool = getPool();
    const params: unknown[] = [roomTypeId];
    let where = 'WHERE room_type_id = $1';
    let idx = 2;
    if (start_date) {
      where += ` AND date >= $${idx++}`;
      params.push(start_date);
    }
    if (end_date) {
      where += ` AND date <= $${idx++}`;
      params.push(end_date);
    }
    const rows = await pool.query(
      `SELECT date, total_units, available_units, version FROM inventory ${where} ORDER BY date`,
      params
    );
    res.json({ data: { room_type_id: roomTypeId, dates: rows.rows } });
  })
);

export { router };
