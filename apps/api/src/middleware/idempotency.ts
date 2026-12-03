import { Request, Response, NextFunction } from 'express';
import { getPool } from '../db/pool.js';
import { logger } from '../logger.js';
import { createHash } from 'crypto';

// In-memory cache for idempotent responses (avoids async DB timing issues on replay)
const idempotencyCache = new Map<string, { status: number; body: unknown }>();

export interface IdempotencyContext {
  key: string | null;
  cached: { status: number; body: unknown } | null;
}

export async function idempotencyMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const key = req.headers['idempotency-key'] as string | undefined;
  const ctx: IdempotencyContext = { key: key ?? null, cached: null };
  (req as any).idempotency = ctx;

  if (!key) {
    next();
    return;
  }

  if (req.method !== 'POST' && req.method !== 'PUT' && req.method !== 'PATCH' && req.method !== 'DELETE') {
    next();
    return;
  }

  const cached = idempotencyCache.get(key);
  if (cached) {
    ctx.cached = cached;
    res.setHeader('x-idempotency-replayed', 'true');
    res.status(cached.status).json(cached.body);
    return;
  }

  try {
    const pool = getPool();
    const existing = await pool.query(
      `SELECT response_status, response_body FROM idempotency_keys
       WHERE key = $1 AND expires_at > now()`,
      [key]
    );

    if (existing.rows.length > 0) {
      const row = existing.rows[0];
      if (row.response_status !== 0) {
        const cachedRow = { status: row.response_status, body: row.response_body };
        idempotencyCache.set(key, cachedRow);
        ctx.cached = cachedRow;
        res.setHeader('x-idempotency-replayed', 'true');
        res.status(row.response_status).json(row.response_body);
        return;
      }
    }

    // Reserve the key early to prevent duplicate concurrent requests
    await pool.query(
      `INSERT INTO idempotency_keys (key, user_id, endpoint, request_hash, response_status, response_body, expires_at)
       VALUES ($1, $2, $3, $4, 0, $5, now() + interval '24 hours')
       ON CONFLICT (key) DO NOTHING`,
       [key, (req as any).user?.sub ?? null, `${req.method} ${req.path}`,
        createHash('sha256').update(JSON.stringify(req.body)).digest('hex'),
        JSON.stringify({ accepted: true })]
    );
  } catch (err) {
    logger.warn({ err, key }, 'Idempotency store lookup failed, proceeding without cache');
  }

  next();
}

export async function storeIdempotentResponse(
  key: string | null,
  status: number,
  body: unknown
): Promise<void> {
  if (!key) return;
  try {
    const pool = getPool();
    await pool.query(
      `UPDATE idempotency_keys SET response_status = $1, response_body = $2 WHERE key = $3`,
      [status, JSON.stringify(body), key]
    );
  } catch (err) {
    logger.warn({ err, key }, 'Failed to store idempotent response');
  }
}

export function captureIdempotentResponse(req: Request, res: Response, next: NextFunction): void {
  const ctx: IdempotencyContext = (req as any).idempotency;
  if (!ctx?.key || ctx.cached) {
    next();
    return;
  }
  const response = res as any;
  const originalJson = response.json.bind(response);
  response.json = (body: unknown) => {
    idempotencyCache.set(ctx.key!, { status: res.statusCode, body });
    storeIdempotentResponse(ctx.key, res.statusCode, body).catch(() => {});
    return originalJson(body);
  };
  next();
}
