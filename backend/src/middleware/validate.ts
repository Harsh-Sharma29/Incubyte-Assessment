import type { NextFunction, Request, Response } from 'express';
import type { z } from 'zod';

export function validateBody<TSchema extends z.ZodTypeAny>(schema: TSchema) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error) {
      next(error);
    }
  };
}
