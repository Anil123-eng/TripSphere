import { Request, Response, NextFunction } from 'express';
import { logger } from '../logger.js';

export class AppError extends Error {
  statusCode: number;
  isOperational: boolean;
  code?: string;

  constructor(message: string, statusCode = 500, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    request_id: string;
    details?: Record<string, unknown>;
  };
}

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = (res as any).getHeader('x-request-id') ?? '';

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code ?? 'ERR_REQUEST',
        message: err.message,
        request_id: requestId
      }
    });
    return;
  }

  // Validation errors from zod thrown as ZodError
  if ((err as any).name === 'ZodError') {
    const issues = (err as any).issues ?? [];
    res.status(400).json({
      error: {
        code: 'ERR_VALIDATION',
        message: 'Invalid request input',
        request_id: requestId,
        details: { issues }
      }
    });
    return;
  }

  // Never leak stack traces or credentials to the client
  logger.error({ err, request_id: requestId }, 'Unhandled error');
  res.status(500).json({
    error: {
      code: 'ERR_INTERNAL',
      message: 'An unexpected error occurred',
      request_id: requestId
    }
  });
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
