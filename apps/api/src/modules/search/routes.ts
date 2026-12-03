import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error-handler.js';
import { validate } from '../../middleware/validation.js';
import { searchClient } from '../../services/search-client.js';
import { getPool } from '../../db/pool.js';

const router = Router();

const searchQuerySchema = z.object({
  destination: z.string().optional(),
  check_in: z.string().optional(),
  check_out: z.string().optional(),
  guests: z.coerce.number().int().min(1).optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20)
});

router.get(
  '/properties',
  authenticate,
  validate(searchQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const { destination, check_in, check_out, guests, page, limit } = (req as any).validated_query as any;
    try {
      const result = await searchClient.search({ destination, check_in, check_out, guests, page, limit });
      return res.json({ data: result, source: 'search_service' });
    } catch {
      // Fallback to direct property listing when the search service is unavailable
      const pool = getPool();
      const params: unknown[] = [];
      let where = 'WHERE p.status = $1';
      params.push('active');
      let idx = 2;
      if (destination) {
        where += ` AND (p.city ILIKE $${idx} OR p.country ILIKE $${idx} OR p.name ILIKE $${idx})`;
        params.push(`%${destination}%`);
        idx++;
      }
      const rows = await pool.query(
        `SELECT p.id, p.name, p.slug, p.city, p.country, p.description FROM properties p ${where} ORDER BY p.created_at DESC LIMIT $${idx} OFFSET $${idx + 1}`,
        [...params, limit, (page - 1) * limit]
      );
      return res.json({ data: { properties: rows.rows }, source: 'database_fallback', warning: 'search_service_unavailable' });
    }
  })
);

export { router };
