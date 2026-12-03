import { Request, Response, NextFunction } from 'express';
import { type ZodSchema } from 'zod';
import { AppError } from './error-handler.js';

export function validate<T>(schema: ZodSchema<T>, source: 'body' | 'query' | 'params' = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const data = source === 'body' ? req.body : source === 'query' ? req.query : req.params;
    const result = schema.safeParse(data);
    if (!result.success) {
      throw new AppError('Invalid request input', 400, 'ERR_VALIDATION');
    }
    (req as any)[`validated_${source}`] = result.data;
    next();
  };
}

export type ValidatedRequest<T> = Request & {
  validated_body?: T;
  validated_query?: T;
  validated_params?: T;
};
