import { Prisma } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError, type ErrorDetail, NotFoundError } from '../utils/errors';

function sendErrorResponse(
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  details: ErrorDetail[] = [],
): void {
  res.status(statusCode).json({
    error: {
      code,
      message,
      details,
    },
  });
}

function isMalformedJsonError(err: unknown): boolean {
  if (!(err instanceof SyntaxError)) {
    return false;
  }
  const candidate = err as SyntaxError & { status?: number; type?: string };
  return candidate.type === 'entity.parse.failed' || candidate.status === 400;
}

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction): void {
  next(new NotFoundError('Route not found'));
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    sendErrorResponse(res, err.statusCode, err.code, err.message, err.details);
    return;
  }

  if (err instanceof ZodError) {
    const details: ErrorDetail[] = err.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }));
    sendErrorResponse(res, 400, 'VALIDATION_ERROR', 'Validation failed', details);
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      sendErrorResponse(res, 409, 'CONFLICT', 'Resource already exists');
      return;
    }

    if (err.code === 'P2025') {
      sendErrorResponse(res, 404, 'NOT_FOUND', 'Requested resource was not found');
      return;
    }
  }

  if (isMalformedJsonError(err)) {
    sendErrorResponse(res, 400, 'INVALID_JSON', 'Malformed JSON request body');
    return;
  }

  sendErrorResponse(res, 500, 'INTERNAL_SERVER_ERROR', 'An unexpected error occurred');
}
