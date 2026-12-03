import { Router } from 'express';
import { z } from 'zod';
import { authenticate, type AuthRequest, canAccessReservation } from '../../middleware/auth.js';
import { AppError, asyncHandler } from '../../middleware/error-handler.js';
import { validate } from '../../middleware/validation.js';
import { getPool } from '../../db/pool.js';

const router = Router();

const listQuerySchema = z.object({
  reservation_id: z.string().uuid()
});

const createGuestSchema = z.object({
  reservation_id: z.string().uuid(),
  first_name: z.string().min(1).max(100),
  last_name: z.string().min(1).max(100),
  email: z.string().email().optional(),
  is_primary: z.coerce.boolean().default(false)
});

router.get(
  '/',
  authenticate,
  validate(listQuerySchema, 'query'),
  asyncHandler(async (req: AuthRequest, res) => {
    const { reservation_id } = (req as any).validated_query as any;
    const pool = getPool();
    const reservation = await pool.query('SELECT traveler_id FROM reservations WHERE id = $1', [reservation_id]);
    if (reservation.rows.length === 0) {
      throw new AppError('Reservation not found', 404, 'ERR_RESERVATION_NOT_FOUND');
    }
    if (!canAccessReservation(req, reservation.rows[0].traveler_id)) {
      throw new AppError('Insufficient permissions', 403, 'ERR_INSUFFICIENT_PERMISSIONS');
    }
    const guests = await pool.query(
      `SELECT id, first_name, last_name, email, is_primary, created_at FROM guests WHERE reservation_id = $1 ORDER BY is_primary DESC, created_at`,
      [reservation_id]
    );
    res.json({ data: { guests: guests.rows } });
  })
);

router.post(
  '/',
  authenticate,
  validate(createGuestSchema, 'body'),
  asyncHandler(async (req: AuthRequest, res) => {
    const { reservation_id, first_name, last_name, email, is_primary } = (req as any).validated_body as any;
    const pool = getPool();
    const reservation = await pool.query('SELECT traveler_id FROM reservations WHERE id = $1', [reservation_id]);
    if (reservation.rows.length === 0) {
      throw new AppError('Reservation not found', 404, 'ERR_RESERVATION_NOT_FOUND');
    }
    if (!canAccessReservation(req, reservation.rows[0].traveler_id)) {
      throw new AppError('Insufficient permissions', 403, 'ERR_INSUFFICIENT_PERMISSIONS');
    }
    const insert = await pool.query(
      `INSERT INTO guests (reservation_id, first_name, last_name, email, is_primary)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, first_name, last_name, email, is_primary, created_at`,
      [reservation_id, first_name, last_name, email ?? null, is_primary]
    );
    res.status(201).json({ data: { guest: insert.rows[0] } });
  })
);

router.patch(
  '/:id',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const pool = getPool();
    const guest = await pool.query(
      `SELECT g.id, g.reservation_id, r.traveler_id FROM guests g JOIN reservations r ON r.id = g.reservation_id WHERE g.id = $1`,
      [req.params.id]
    );
    if (guest.rows.length === 0) {
      throw new AppError('Guest not found', 404, 'ERR_GUEST_NOT_FOUND');
    }
    const g = guest.rows[0];
    if (!canAccessReservation(req, g.traveler_id)) {
      throw new AppError('Insufficient permissions', 403, 'ERR_INSUFFICIENT_PERMISSIONS');
    }
    const fields = req.body;
    const sets: string[] = [];
    const values: unknown[] = [];
    let idx = 1;
    for (const [key, value] of Object.entries(fields)) {
      if (value === undefined) continue;
      sets.push(`${key} = $${idx++}`);
      values.push(value);
    }
    if (sets.length === 0) {
      throw new AppError('No fields to update', 400, 'ERR_NO_FIELDS');
    }
    values.push(req.params.id);
    const updated = await pool.query(
      `UPDATE guests SET ${sets.join(', ')} WHERE id = $${idx} RETURNING id, first_name, last_name, email, is_primary`,
      values
    );
    res.json({ data: { guest: updated.rows[0] } });
  })
);

export { router };
