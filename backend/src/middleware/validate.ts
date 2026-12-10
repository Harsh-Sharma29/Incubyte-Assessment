import type { NextFunction, Request, Response } from 'express';
import type { z } from 'zod';

type RequestPart = 'body' | 'params' | 'query';

function validatePart<TSchema extends z.ZodTypeAny>(part: RequestPart, schema: TSchema) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req[part]);
      if (part === 'body') {
        req.body = parsed;
      } else if (part === 'params') {
        req.params = parsed as Request['params'];
      } else {
        req.query = parsed as Request['query'];
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function validateBody<TSchema extends z.ZodTypeAny>(schema: TSchema) {
  return validatePart('body', schema);
}

export function validateParams<TSchema extends z.ZodTypeAny>(schema: TSchema) {
  return validatePart('params', schema);
}

export function validateQuery<TSchema extends z.ZodTypeAny>(schema: TSchema) {
  return validatePart('query', schema);
}
