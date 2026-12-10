import { UserRole } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { UnauthorizedError } from '../../src/utils/errors';
import { signAccessToken, verifyAccessToken } from '../../src/utils/jwt';

describe('JWT verification (verifyAccessToken)', () => {
  const userId = '550e8400-e29b-41d4-a716-446655440000';

  function getTestSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET must be set in test environment');
    }
    return secret;
  }

  it('verifies a valid HS256 token and returns typed sub and role claims', () => {
    const userToken = signAccessToken({ sub: userId, role: UserRole.USER });
    const adminToken = signAccessToken({ sub: userId, role: UserRole.ADMIN });

    expect(verifyAccessToken(userToken)).toEqual({
      sub: userId,
      role: UserRole.USER,
    });
    expect(verifyAccessToken(adminToken)).toEqual({
      sub: userId,
      role: UserRole.ADMIN,
    });
  });

  it('rejects tokens signed with an invalid secret without leaking secret or token', () => {
    const badToken = jwt.sign({ role: UserRole.USER }, 'wrong-secret-key-at-least-32-characters', {
      algorithm: 'HS256',
      subject: userId,
      expiresIn: '1h',
    });

    let caughtError: unknown;
    try {
      verifyAccessToken(badToken);
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeInstanceOf(UnauthorizedError);
    const message = (caughtError as Error).message;
    expect(message).not.toContain(getTestSecret());
    expect(message).not.toContain(badToken);
  });

  it('rejects malformed or empty tokens with UnauthorizedError', () => {
    for (const badToken of ['', '   ', 'not.a.valid.jwt', 'abc.def']) {
      expect(() => verifyAccessToken(badToken)).toThrow(UnauthorizedError);
    }
  });

  it('rejects expired tokens with UnauthorizedError', () => {
    const expiredToken = jwt.sign({ role: UserRole.USER }, getTestSecret(), {
      algorithm: 'HS256',
      subject: userId,
      expiresIn: -10,
    });

    expect(() => verifyAccessToken(expiredToken)).toThrow(UnauthorizedError);
  });

  it('rejects tokens missing sub or having blank sub claim', () => {
    const missingSub = jwt.sign({ role: UserRole.USER }, getTestSecret(), {
      algorithm: 'HS256',
      expiresIn: '1h',
    });
    const blankSub = jwt.sign({ role: UserRole.USER }, getTestSecret(), {
      algorithm: 'HS256',
      subject: '   ',
      expiresIn: '1h',
    });

    expect(() => verifyAccessToken(missingSub)).toThrow(UnauthorizedError);
    expect(() => verifyAccessToken(blankSub)).toThrow(UnauthorizedError);
  });

  it('rejects tokens with invalid or missing role claim', () => {
    const invalidRole = jwt.sign({ role: 'SUPERADMIN' }, getTestSecret(), {
      algorithm: 'HS256',
      subject: userId,
      expiresIn: '1h',
    });
    const missingRole = jwt.sign({}, getTestSecret(), {
      algorithm: 'HS256',
      subject: userId,
      expiresIn: '1h',
    });

    expect(() => verifyAccessToken(invalidRole)).toThrow(UnauthorizedError);
    expect(() => verifyAccessToken(missingRole)).toThrow(UnauthorizedError);
  });

  it('rejects tokens signed with unsupported algorithms (e.g., HS384 or alg=none)', () => {
    const hs384Token = jwt.sign({ role: UserRole.USER }, getTestSecret(), {
      algorithm: 'HS384',
      subject: userId,
      expiresIn: '1h',
    });

    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({ sub: userId, role: UserRole.ADMIN, exp: Math.floor(Date.now() / 1000) + 3600 }),
    ).toString('base64url');
    const algNoneToken = `${header}.${payload}.`;

    expect(() => verifyAccessToken(hs384Token)).toThrow(UnauthorizedError);
    expect(() => verifyAccessToken(algNoneToken)).toThrow(UnauthorizedError);
  });
});
