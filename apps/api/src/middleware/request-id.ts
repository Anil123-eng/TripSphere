import { Request, Response, NextFunction } from 'express';

const HEADER = 'x-request-id';

export function requestIdMiddleware(_req: Request, res: Response, next: NextFunction): void {
  const id = (res as any).getHeader(HEADER);
  const requestId = (id as string) || crypto.randomUUID();
  res.setHeader(HEADER, requestId);
  (_req as any).requestId = requestId;
  next();
}

export function getRequestId(_req: Request): string {
  return (_req as any).requestId ?? '';
}
