import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole, type AuthRequest } from '../../middleware/auth.js';
import { AppError, asyncHandler } from '../../middleware/error-handler.js';
import { validate } from '../../middleware/validation.js';
import { getPool } from '../../db/pool.js';

const router = Router();

const listQuerySchema = z.object({
  city: z.string().optional(),
  country: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20)
});

const createPropertySchema = z.object({
  name: z.string().min(1).max(200),
  slug: z.string().min(1).max(200),
  description: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  country_code: z.string().length(2).optional(),
  latitude: z.coerce.number().optional(),
  longitude: z.coerce.number().optional()
});

const updatePropertySchema = createPropertySchema.partial();

const createRoomTypeSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  capacity: z.coerce.number().int().min(1).default(2),
  base_occupancy: z.coerce.number().int().min(1).default(2),
  max_occupancy: z.coerce.number().int().min(1).default(4),
  total_units: z.coerce.number().int().min(1).default(1),
  amenities: z.array(z.string()).default([]),
  status: z.enum(['active', 'inactive', 'maintenance']).default('active')
});

router.get(
  '/',
  validate(listQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const { city, country, search, page, limit } = (req as any).validated_query as any;
    const pool = getPool();
    const params: unknown[] = [];
    let where = 'WHERE p.status = $1';
    params.push('active');
    let paramIdx = 2;
    if (city) {
      where += ` AND p.city ILIKE $${paramIdx}`;
      params.push(`%${city}%`);
      paramIdx++;
    }
    if (country) {
      where += ` AND p.country ILIKE $${paramIdx}`;
      params.push(`%${country}%`);
      paramIdx++;
    }
    if (search) {
      where += ` AND (p.name ILIKE $${paramIdx} OR p.city ILIKE $${paramIdx} OR p.description ILIKE $${paramIdx})`;
      params.push(`%${search}%`);
      paramIdx++;
    }
    const offset = (page - 1) * limit;
    const countResult = await pool.query(
      `SELECT count(*) FROM properties p ${where}`,
      params
    );
    const total = Number(countResult.rows[0].count);
    const data = await pool.query(
      `SELECT p.id, p.manager_id, p.name, p.slug, p.description, p.address, p.city, p.country,
              p.country_code, p.latitude, p.longitude, p.check_in_time, p.check_out_time,
              p.status, p.created_at, p.updated_at,
              (SELECT pi.image_url FROM property_images pi WHERE pi.property_id = p.id AND pi.is_cover = true LIMIT 1) AS cover_image_url,
              (SELECT min(rp.base_price) FROM rate_plans rp
                 JOIN room_types rt ON rt.id = rp.room_type_id
                WHERE rt.property_id = p.id AND rt.status = 'active' AND rp.is_active = true) AS price_per_night
       FROM properties p ${where}
       ORDER BY p.created_at DESC
       LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
      [...params, limit, offset]
    );
    res.json({
      data: data.rows,
      meta: { page, limit, total, total_pages: Math.ceil(total / limit) }
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const propertyId = req.params.id;
    const pool = getPool();
    const property = await pool.query(
      `SELECT p.id, p.manager_id, p.name, p.slug, p.description, p.address, p.city, p.country,
              p.country_code, p.latitude, p.longitude, p.check_in_time, p.check_out_time,
              p.status, p.created_at, p.updated_at
       FROM properties p WHERE p.id = $1`,
      [propertyId]
    );
    if (property.rows.length === 0) {
      throw new AppError('Property not found', 404, 'ERR_PROPERTY_NOT_FOUND');
    }
    const roomTypes = await pool.query(
      `SELECT rt.id, rt.property_id, rt.name, rt.description, rt.capacity, rt.base_occupancy, rt.max_occupancy,
              rt.total_units, rt.amenities, rt.status, rt.created_at, rt.updated_at,
              (SELECT min(rp.base_price) FROM rate_plans rp WHERE rp.room_type_id = rt.id AND rp.is_active = true) AS base_price
       FROM room_types rt WHERE rt.property_id = $1 AND rt.status = 'active'
       ORDER BY rt.name`,
      [propertyId]
    );
    const images = await pool.query(
      `SELECT id, image_url, alt_text, is_cover, display_order FROM property_images WHERE property_id = $1 ORDER BY display_order, created_at`,
      [propertyId]
    );
    res.json({ data: { property: property.rows[0], room_types: roomTypes.rows, images: images.rows } });
  })
);

router.post(
  '/',
  authenticate,
  requireRole('property_manager', 'platform_administrator'),
  validate(createPropertySchema, 'body'),
  asyncHandler(async (req: AuthRequest, res) => {
    const { name, slug, description, address, city, country, country_code, latitude, longitude } =
      (req as any).validated_body as any;
    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const slugCheck = await client.query('SELECT id FROM properties WHERE slug = $1', [slug]);
      if (slugCheck.rows.length > 0) {
        throw new AppError('Slug already in use', 409, 'ERR_SLUG_EXISTS');
      }
      const insert = await client.query(
        `INSERT INTO properties (manager_id, name, slug, description, address, city, country, country_code, latitude, longitude)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING id, name, slug, description, address, city, country, country_code, latitude, longitude, status, created_at`,
        [req.user!.sub, name, slug, description ?? null, address ?? null, city ?? null, country ?? null, country_code ?? null, latitude ?? null, longitude ?? null]
      );
      await client.query('COMMIT');
      res.status(201).json({ data: { property: insert.rows[0] } });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  })
);

router.put(
  '/:id',
  authenticate,
  requireRole('property_manager', 'platform_administrator'),
  validate(updatePropertySchema, 'body'),
  asyncHandler(async (req: AuthRequest, res) => {
    const pool = getPool();
    const existing = await pool.query('SELECT manager_id FROM properties WHERE id = $1', [req.params.id]);
    if (existing.rows.length === 0) {
      throw new AppError('Property not found', 404, 'ERR_PROPERTY_NOT_FOUND');
    }
    const property = existing.rows[0];
    if (req.user!.role !== 'platform_administrator' && req.user!.sub !== property.manager_id) {
      throw new AppError('Insufficient permissions', 403, 'ERR_INSUFFICIENT_PERMISSIONS');
    }
    const fields = (req as any).validated_body as any;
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
    sets.push(`updated_at = now()`);
    values.push(req.params.id);
    const updated = await pool.query(
      `UPDATE properties SET ${sets.join(', ')} WHERE id = $${idx} RETURNING id, name, slug, description, address, city, country, country_code, status, updated_at`,
      values
    );
    res.json({ data: { property: updated.rows[0] } });
  })
);

router.get(
  '/:id/room-types',
  asyncHandler(async (req, res) => {
    const roomTypes = await getPool().query(
      `SELECT rt.id, rt.property_id, rt.name, rt.description, rt.capacity, rt.base_occupancy, rt.max_occupancy,
              rt.total_units, rt.amenities, rt.status, rt.created_at, rt.updated_at,
              (SELECT min(rp.base_price) FROM rate_plans rp WHERE rp.room_type_id = rt.id AND rp.is_active = true) AS base_price
       FROM room_types rt WHERE rt.property_id = $1
       ORDER BY rt.name`,
      [req.params.id]
    );
    res.json({ data: { room_types: roomTypes.rows } });
  })
);

router.post(
  '/:id/room-types',
  authenticate,
  requireRole('property_manager', 'platform_administrator'),
  validate(createRoomTypeSchema, 'body'),
  asyncHandler(async (req: AuthRequest, res) => {
    const pool = getPool();
    const existing = await pool.query('SELECT manager_id FROM properties WHERE id = $1', [req.params.id]);
    if (existing.rows.length === 0) {
      throw new AppError('Property not found', 404, 'ERR_PROPERTY_NOT_FOUND');
    }
    if (req.user!.role !== 'platform_administrator' && req.user!.sub !== existing.rows[0].manager_id) {
      throw new AppError('Insufficient permissions', 403, 'ERR_INSUFFICIENT_PERMISSIONS');
    }
    const { name, description, capacity, base_occupancy, max_occupancy, total_units, amenities, status } =
      (req as any).validated_body as any;
    if (base_occupancy > capacity || max_occupancy < capacity) {
      throw new AppError('Invalid occupancy configuration', 400, 'ERR_INVALID_OCCUPANCY');
    }
    const insert = await getPool().query(
      `INSERT INTO room_types (property_id, name, description, capacity, base_occupancy, max_occupancy, total_units, amenities, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, name, description, capacity, base_occupancy, max_occupancy, total_units, amenities, status`,
      [req.params.id, name, description ?? null, capacity, base_occupancy, max_occupancy, total_units, JSON.stringify(amenities), status]
    );
    res.status(201).json({ data: { room_type: insert.rows[0] } });
  })
);

export { router };
