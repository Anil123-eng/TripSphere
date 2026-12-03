import { Router } from 'express';
import { z } from 'zod';
import jwt from 'jsonwebtoken';
import { authenticate, signAccessToken, signRefreshToken, type AuthRequest } from '../../middleware/auth.js';
import { AppError, asyncHandler } from '../../middleware/error-handler.js';
import { validate } from '../../middleware/validation.js';
import { getPool } from '../../db/pool.js';
import { getConfig } from '../../config.js';

const config = getConfig();
const router = Router();
const publicRouter = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  first_name: z.string().min(1).max(100).optional(),
  last_name: z.string().min(1).max(100).optional(),
  role: z.enum(['traveler']).default('traveler')
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

function setTokenCookies(res: any, accessToken: string, refreshToken: string) {
  res.cookie(config.SESSION_COOKIE_NAME, accessToken, {
    httpOnly: true,
    secure: config.SESSION_COOKIE_SECURE,
    sameSite: config.SESSION_COOKIE_SAME_SITE,
    maxAge: 15 * 60 * 1000,
    path: '/'
  });
  res.cookie('trip_refresh', refreshToken, {
    httpOnly: true,
    secure: config.SESSION_COOKIE_SECURE,
    sameSite: config.SESSION_COOKIE_SAME_SITE,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/'
  });
}

function clearTokenCookies(res: any) {
  res.clearCookie(config.SESSION_COOKIE_NAME, { path: '/' });
  res.clearCookie('trip_refresh', { path: '/' });
}

publicRouter.post(
  '/register',
  validate(registerSchema, 'body'),
  asyncHandler(async (req, res) => {
    const { email, password, first_name, last_name, role } = (req as any).validated_body as any;
    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const existing = await client.query('SELECT id FROM users WHERE email = $1', [email]);
      if (existing.rows.length > 0) {
        throw new AppError('Email already registered', 409, 'ERR_EMAIL_EXISTS');
      }
      const { default: bcrypt } = await import('bcryptjs');
      const passwordHash = await bcrypt.hash(password, config.BCRYPT_SALT_ROUNDS);
      const roleRow = await client.query('SELECT id FROM roles WHERE name = $1', [role]);
      if (roleRow.rows.length === 0) {
        throw new AppError('Invalid role', 400, 'ERR_INVALID_ROLE');
      }
      const insert = await client.query(
        `INSERT INTO users (email, password_hash, role_id) VALUES ($1, $2, $3) RETURNING id, email, role_id`,
        [email, passwordHash, roleRow.rows[0].id]
      );
      const user = insert.rows[0];
      if (first_name || last_name) {
        await client.query(
          `INSERT INTO user_profiles (user_id, first_name, last_name) VALUES ($1, $2, $3)`,
          [user.id, first_name ?? null, last_name ?? null]
        );
      }
      await client.query('COMMIT');

      const roleName = await client.query('SELECT name FROM roles WHERE id = $1', [user.role_id]);
      const accessToken = signAccessToken({ sub: user.id, email, role: roleName.rows[0]?.name ?? role });
      const refreshToken = signRefreshToken({ sub: user.id, email, role: roleName.rows[0]?.name ?? role });
      setTokenCookies(res, accessToken, refreshToken);

      res.status(201).json({
        data: { user: { id: user.id, email, role: roleName.rows[0]?.name ?? role } }
      });
    } finally {
      client.release();
    }
  })
);

publicRouter.post(
  '/login',
  validate(loginSchema, 'body'),
  asyncHandler(async (req, res) => {
    const { email, password } = (req as any).validated_body as any;
    const { default: bcrypt } = await import('bcryptjs');
    const result = await getPool().query(
      `SELECT u.id, u.email, u.password_hash, u.role_id, u.is_active, r.name AS role_name
       FROM users u JOIN roles r ON r.id = u.role_id WHERE u.email = $1`,
      [email]
    );
    const user = result.rows[0];
    if (!user || !user.is_active) {
      throw new AppError('Invalid credentials', 401, 'ERR_INVALID_CREDENTIALS');
    }
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      throw new AppError('Invalid credentials', 401, 'ERR_INVALID_CREDENTIALS');
    }
    const accessToken = signAccessToken({ sub: user.id, email: user.email, role: user.role_name });
    const refreshToken = signRefreshToken({ sub: user.id, email: user.email, role: user.role_name });
    setTokenCookies(res, accessToken, refreshToken);
    res.json({
      data: { user: { id: user.id, email: user.email, role: user.role_name } }
    });
  })
);

publicRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const refreshToken = req.cookies?.['trip_refresh'];
    if (!refreshToken) {
      throw new AppError('Refresh token required', 401, 'ERR_REFRESH_TOKEN_REQUIRED');
    }
    try {
      const payload = jwtVerifyRefresh(refreshToken);
      const accessToken = signAccessToken({
        sub: payload.sub,
        email: payload.email,
        role: payload.role
      });
      res.cookie(config.SESSION_COOKIE_NAME, accessToken, {
        httpOnly: true,
        secure: config.SESSION_COOKIE_SECURE,
        sameSite: config.SESSION_COOKIE_SAME_SITE,
        maxAge: 15 * 60 * 1000,
        path: '/'
      });
      res.json({ data: { refreshed: true } });
    } catch {
      throw new AppError('Invalid or expired refresh token', 401, 'ERR_INVALID_REFRESH_TOKEN');
    }
  })
);

publicRouter.post('/logout', (_req, res) => {
  clearTokenCookies(res);
  res.json({ data: { logged_out: true } });
});

router.post(
  '/logout',
  authenticate,
  asyncHandler(async (_req, res) => {
    clearTokenCookies(res);
    res.json({ data: { logged_out: true } });
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    res.json({ data: { user } });
  })
);

function jwtVerifyRefresh(token: string) {
  return jwt.verify(token, config.JWT_REFRESH_SECRET) as {
    sub: string;
    email: string;
    role: string;
    type: string;
  };
}

export { router, publicRouter };
