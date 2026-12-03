import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import type { Secret, SignOptions } from 'jsonwebtoken';
import { AppError } from './error-handler.js';
import { getConfig } from '../config.js';

export interface TokenPayload {
  sub: string;
  email: string;
  role: string;
  type: 'access' | 'refresh';
}

export interface AuthRequest extends Request {
  user?: TokenPayload;
}

const config = getConfig();
const ACCESS_SECRET: Secret = config.JWT_ACCESS_SECRET;
const REFRESH_SECRET: Secret = config.JWT_REFRESH_SECRET;

const signOptions: SignOptions = {};

export function signAccessToken(payload: Omit<TokenPayload, 'type'>): string {
  return jwt.sign({ ...payload, type: 'access' }, ACCESS_SECRET, {
    ...signOptions,
    expiresIn: config.JWT_ACCESS_TTL,
  } as SignOptions);
}

export function signRefreshToken(payload: Omit<TokenPayload, 'type'>): string {
  return jwt.sign({ ...payload, type: 'refresh' }, REFRESH_SECRET, {
    ...signOptions,
    expiresIn: config.JWT_REFRESH_TTL,
  } as SignOptions);
}

export function verifyAccessToken(token: string): TokenPayload {
  return jwt.verify(token, ACCESS_SECRET) as TokenPayload;
}

export function verifyRefreshToken(token: string): TokenPayload {
  return jwt.verify(token, REFRESH_SECRET) as TokenPayload;
}

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  let token: string | undefined;

  if (authHeader?.startsWith('Bearer ')) {
    token = authHeader.slice(7);
  } else if (req.cookies?.[config.SESSION_COOKIE_NAME]) {
    token = req.cookies[config.SESSION_COOKIE_NAME];
  }

  if (!token) {
    return next(new AppError('Authentication required', 401, 'ERR_AUTHENTICATION_REQUIRED'));
  }

  try {
    (req as AuthRequest).user = verifyAccessToken(token);
    next();
  } catch {
    next(new AppError('Invalid or expired token', 401, 'ERR_INVALID_TOKEN'));
  }
}

export function requireRole(...allowedRoles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = (req as AuthRequest).user;
    if (!user) {
      return next(new AppError('Authentication required', 401, 'ERR_AUTHENTICATION_REQUIRED'));
    }
    if (!allowedRoles.includes(user.role)) {
      return next(new AppError('Insufficient permissions', 403, 'ERR_INSUFFICIENT_PERMISSIONS'));
    }
    next();
  };
}

export function canAccessReservation(req: AuthRequest, reservationTravelerId: string): boolean {
  const user = req.user;
  if (!user) return false;
  if (user.role === 'platform_administrator' || user.role === 'booking_support_agent') {
    return true;
  }
  return user.sub === reservationTravelerId;
}
