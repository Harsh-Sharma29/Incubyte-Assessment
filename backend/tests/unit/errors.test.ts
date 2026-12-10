import { describe, expect, it } from 'vitest';
import {
  AppError,
  ConflictError,
  ForbiddenError,
  InternalServerError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../src/utils/errors';

describe('Custom application error classes', () => {
  it('constructs base AppError with statusCode, code, message, and optional details', () => {
    const error = new AppError('Custom failure', 422, 'UNPROCESSABLE', [
      { field: 'tickets', message: 'Must be positive' },
    ]);

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(AppError);
    expect(error.message).toBe('Custom failure');
    expect(error.statusCode).toBe(422);
    expect(error.code).toBe('UNPROCESSABLE');
    expect(error.details).toEqual([{ field: 'tickets', message: 'Must be positive' }]);
  });

  it('creates NotFoundError with 404 and default code', () => {
    const error = new NotFoundError('Event not found');
    expect(error).toBeInstanceOf(AppError);
    expect(error.statusCode).toBe(404);
    expect(error.code).toBe('NOT_FOUND');
    expect(error.message).toBe('Event not found');
    expect(error.details).toEqual([]);
  });

  it('creates ValidationError with 400 and structured details', () => {
    const details = [{ field: 'email', message: 'Invalid email address' }];
    const error = new ValidationError('Invalid request data', details);

    expect(error).toBeInstanceOf(AppError);
    expect(error.statusCode).toBe(400);
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.details).toEqual(details);
  });

  it('creates UnauthorizedError, ForbiddenError, ConflictError, and InternalServerError', () => {
    const unauthorized = new UnauthorizedError('Authentication required');
    expect(unauthorized.statusCode).toBe(401);
    expect(unauthorized.code).toBe('UNAUTHORIZED');

    const forbidden = new ForbiddenError('Admin role required');
    expect(forbidden.statusCode).toBe(403);
    expect(forbidden.code).toBe('FORBIDDEN');

    const conflict = new ConflictError('Not enough seats available', 'INSUFFICIENT_SEATS');
    expect(conflict.statusCode).toBe(409);
    expect(conflict.code).toBe('INSUFFICIENT_SEATS');

    const internal = new InternalServerError();
    expect(internal.statusCode).toBe(500);
    expect(internal.code).toBe('INTERNAL_SERVER_ERROR');
  });
});
