import { UserRole } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { authorizeRole } from '../../src/middleware/authorizeRole';
import { ForbiddenError, UnauthorizedError } from '../../src/utils/errors';

describe('authorizeRole middleware (unit)', () => {
  const res = {} as Response;

  it('calls next with UnauthorizedError when req.user is missing', () => {
    const middleware = authorizeRole(UserRole.ADMIN);
    const req = {} as Request;
    const next = vi.fn() as unknown as NextFunction;

    middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const errorArg = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(errorArg).toBeInstanceOf(UnauthorizedError);
  });

  it('calls next with ForbiddenError when authenticated USER accesses ADMIN-only resource', () => {
    const middleware = authorizeRole(UserRole.ADMIN);
    const req = {
      user: {
        id: '550e8400-e29b-41d4-a716-446655440001',
        name: 'Regular User',
        email: 'user@example.com',
        role: UserRole.USER,
      },
    } as Request;
    const next = vi.fn() as unknown as NextFunction;

    middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const errorArg = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(errorArg).toBeInstanceOf(ForbiddenError);
  });

  it('calls next() with no error when current database role is ADMIN for ADMIN-only resource', () => {
    const middleware = authorizeRole(UserRole.ADMIN);
    const req = {
      user: {
        id: '550e8400-e29b-41d4-a716-446655440002',
        name: 'Admin User',
        email: 'admin@example.com',
        role: UserRole.ADMIN,
      },
    } as Request;
    const next = vi.fn() as unknown as NextFunction;

    middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
  });

  it('supports multiple allowed roles', () => {
    const middleware = authorizeRole(UserRole.USER, UserRole.ADMIN);
    const userReq = {
      user: {
        id: '550e8400-e29b-41d4-a716-446655440001',
        name: 'Regular User',
        email: 'user@example.com',
        role: UserRole.USER,
      },
    } as Request;
    const adminReq = {
      user: {
        id: '550e8400-e29b-41d4-a716-446655440002',
        name: 'Admin User',
        email: 'admin@example.com',
        role: UserRole.ADMIN,
      },
    } as Request;

    const userNext = vi.fn() as unknown as NextFunction;
    const adminNext = vi.fn() as unknown as NextFunction;

    middleware(userReq, res, userNext);
    middleware(adminReq, res, adminNext);

    expect(userNext).toHaveBeenCalledWith();
    expect(adminNext).toHaveBeenCalledWith();
  });
});
