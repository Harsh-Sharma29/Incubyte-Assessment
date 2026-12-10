import { UserRole } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../../src/database/prisma';
import { authenticate } from '../../src/middleware/authenticate';
import { UnauthorizedError } from '../../src/utils/errors';
import { signAccessToken } from '../../src/utils/jwt';

function createMockRequest(authorizationHeader?: string): Request {
  return {
    headers: authorizationHeader !== undefined ? { authorization: authorizationHeader } : {},
  } as Request;
}

describe('authenticate middleware (unit)', () => {
  const userId = '550e8400-e29b-41d4-a716-446655440001';

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('calls next with UnauthorizedError when Authorization header is missing', async () => {
    const req = createMockRequest();
    const res = {} as Response;
    const next = vi.fn() as unknown as NextFunction;

    await authenticate(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const errorArg = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(errorArg).toBeInstanceOf(UnauthorizedError);
    expect(req.user).toBeUndefined();
  });

  it('calls next with UnauthorizedError for invalid Authorization scheme or empty Bearer token', async () => {
    for (const header of ['Basic abc123', 'Token xyz', 'Bearer', 'Bearer   ']) {
      const req = createMockRequest(header);
      const res = {} as Response;
      const next = vi.fn() as unknown as NextFunction;

      await authenticate(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      const errorArg = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0];
      expect(errorArg).toBeInstanceOf(UnauthorizedError);
      expect(req.user).toBeUndefined();
    }
  });

  it('calls next with UnauthorizedError for invalid or expired JWTs without leaking secrets', async () => {
    const expiredToken = jwt.sign({ role: UserRole.USER }, process.env.JWT_SECRET!, {
      algorithm: 'HS256',
      subject: userId,
      expiresIn: -10,
    });

    for (const token of ['not.a.valid.jwt', expiredToken]) {
      const req = createMockRequest(`Bearer ${token}`);
      const res = {} as Response;
      const next = vi.fn() as unknown as NextFunction;

      await authenticate(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      const errorArg = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0] as Error;
      expect(errorArg).toBeInstanceOf(UnauthorizedError);
      expect(errorArg.message).not.toContain(process.env.JWT_SECRET!);
      expect(errorArg.message).not.toContain(token);
      expect(req.user).toBeUndefined();
    }
  });

  it('attaches current database user with safe fields and calls next() when token and user are valid', async () => {
    const dbUser = {
      id: userId,
      name: 'Harsh Sharma',
      email: 'harsh@example.com',
      role: UserRole.USER,
    };

    const findUniqueSpy = vi.spyOn(prisma.user, 'findUnique').mockResolvedValueOnce(dbUser as never);

    const token = signAccessToken({ sub: userId, role: UserRole.USER });
    const req = createMockRequest(`Bearer ${token}`);
    const res = {} as Response;
    const next = vi.fn() as unknown as NextFunction;

    await authenticate(req, res, next);

    expect(findUniqueSpy).toHaveBeenCalledWith({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });
    expect(req.user).toEqual(dbUser);
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
  });

  it('calls next with UnauthorizedError when database user does not exist', async () => {
    vi.spyOn(prisma.user, 'findUnique').mockResolvedValueOnce(null);

    const token = signAccessToken({ sub: userId, role: UserRole.USER });
    const req = createMockRequest(`Bearer ${token}`);
    const res = {} as Response;
    const next = vi.fn() as unknown as NextFunction;

    await authenticate(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const errorArg = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(errorArg).toBeInstanceOf(UnauthorizedError);
    expect(req.user).toBeUndefined();
  });

  it('forwards unexpected database lookup errors safely to centralized error handling', async () => {
    const dbError = new Error('Connection failed postgresql://postgres:secret@127.0.0.1:5433/db');
    vi.spyOn(prisma.user, 'findUnique').mockRejectedValueOnce(dbError);

    const token = signAccessToken({ sub: userId, role: UserRole.USER });
    const req = createMockRequest(`Bearer ${token}`);
    const res = {} as Response;
    const next = vi.fn() as unknown as NextFunction;

    await authenticate(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith(dbError);
    expect(req.user).toBeUndefined();
  });
});
