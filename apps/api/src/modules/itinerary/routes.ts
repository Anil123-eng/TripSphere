import { Router } from 'express';
import { authenticate, type AuthRequest, canAccessReservation } from '../../middleware/auth.js';
import { AppError, asyncHandler } from '../../middleware/error-handler.js';
import { getPool } from '../../db/pool.js';

const router = Router();

router.get(
  '/',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const pool = getPool();
    const isStaff = req.user!.role === 'platform_administrator' || req.user!.role === 'booking_support_agent';
    const params: unknown[] = [];
    let where = '';
    if (!isStaff) {
      where = 'WHERE r.traveler_id = $1';
      params.push(req.user!.sub);
    }
    const itinerary = await pool.query(
      `SELECT r.id, r.booking_reference, p.name AS property_name, rt.name AS room_type,
              r.check_in_date, r.check_out_date, r.guest_count, r.status, r.total_amount, r.currency,
              r.payment_status, r.created_at
       FROM reservations r
       JOIN properties p ON p.id = r.property_id
       JOIN room_types rt ON rt.id = r.room_type_id
       ${where}
       ORDER BY r.check_in_date DESC`,
      params
    );
    const upcoming = itinerary.rows.filter((r: any) => r.status === 'confirmed' || r.status === 'pending');
    const past = itinerary.rows.filter((r: any) => r.status === 'cancelled');
    res.json({
      data: { itinerary: itinerary.rows, upcoming, past, total: itinerary.rows.length }
    });
  })
);

router.get(
  '/:id',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const pool = getPool();
    const reservation = await pool.query(
      `SELECT r.id, r.booking_reference, p.name AS property_name, rt.name AS room_type,
              r.check_in_date, r.check_out_date, r.guest_count, r.status, r.total_amount, r.currency,
              r.payment_status, r.created_at, r.cancelled_at
       FROM reservations r
       JOIN properties p ON p.id = r.property_id
       JOIN room_types rt ON rt.id = r.room_type_id
       WHERE r.id = $1`,
      [req.params.id]
    );
    if (reservation.rows.length === 0) {
      throw new AppError('Reservation not found', 404, 'ERR_RESERVATION_NOT_FOUND');
    }
    const r = reservation.rows[0];
    if (!canAccessReservation(req, r.traveler_id)) {
      throw new AppError('Insufficient permissions', 403, 'ERR_INSUFFICIENT_PERMISSIONS');
    }
    res.json({ data: { reservation: r } });
  })
);

export { router };
