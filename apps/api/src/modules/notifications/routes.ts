import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole, type AuthRequest } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error-handler.js';
import { validate } from '../../middleware/validation.js';
import { getPool } from '../../db/pool.js';

const router = Router();

const listQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(50)
});

router.get(
  '/',
  authenticate,
  validate(listQuerySchema, 'query'),
  asyncHandler(async (req: AuthRequest, res) => {
    const { page, limit } = (req as any).validated_query as any;
    const isStaff = req.user!.role === 'platform_administrator' || req.user!.role === 'booking_support_agent';
    const params: unknown[] = [];
    let where = '';
    if (!isStaff) {
      where = 'WHERE user_id = $1';
      params.push(req.user!.sub);
    }
    const offset = (page - 1) * limit;
    const count = await getPool().query(`SELECT count(*) FROM notifications ${where}`, params);
    const total = Number(count.rows[0].count);
    const rows = await getPool().query(
      `SELECT id, type, channel, template, recipient, status, payload, sent_at, created_at
       FROM notifications ${where}
       ORDER BY created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    res.json({ data: { notifications: rows.rows }, meta: { page, limit, total } });
  })
);

const sendSchema = z.object({
  user_id: z.string().uuid(),
  type: z.string().min(1).max(64),
  channel: z.enum(['email', 'in_app', 'sms']).default('email'),
  template: z.string().optional(),
  recipient: z.string().email().optional(),
  payload: z.record(z.any()).default({})
});

router.post(
  '/',
  authenticate,
  requireRole('platform_administrator', 'booking_support_agent'),
  validate(sendSchema, 'body'),
  asyncHandler(async (req: AuthRequest, res) => {
    const { user_id, type, channel, template, recipient, payload } = (req as any).validated_body as any;
    const insert = await getPool().query(
      `INSERT INTO notifications (user_id, type, channel, template, recipient, status, payload)
       VALUES ($1, $2, $3, $4, $5, 'pending', $6)
       RETURNING id, user_id, type, channel, status, created_at`,
      [user_id, type, channel, template ?? null, recipient ?? null, JSON.stringify(payload)]
    );
    res.status(201).json({ data: { notification: insert.rows[0] } });
  })
);

export { router };
