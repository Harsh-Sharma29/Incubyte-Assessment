import { UserRole } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { parseEnv } from '../config/env';
import { UnauthorizedError } from './errors';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
}

const ALLOWED_JWT_ALGORITHM: jwt.Algorithm = 'HS256';
const INVALID_TOKEN_MESSAGE = 'Invalid or expired authentication token';

function isValidUserRole(value: unknown): value is UserRole {
  return value === UserRole.USER || value === UserRole.ADMIN;
}

export function signAccessToken(payload: AccessTokenPayload): string {
  const env = parseEnv();

  return jwt.sign({ role: payload.role }, env.JWT_SECRET, {
    algorithm: ALLOWED_JWT_ALGORITHM,
    subject: payload.sub,
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  if (typeof token !== 'string' || token.trim().length === 0) {
    throw new UnauthorizedError(INVALID_TOKEN_MESSAGE);
  }

  const env = parseEnv();

  let decoded: string | jwt.JwtPayload;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: [ALLOWED_JWT_ALGORITHM],
    });
  } catch {
    throw new UnauthorizedError(INVALID_TOKEN_MESSAGE);
  }

  if (typeof decoded !== 'object' || decoded === null) {
    throw new UnauthorizedError(INVALID_TOKEN_MESSAGE);
  }

  const subject = decoded.sub;
  const role = decoded.role;

  if (typeof subject !== 'string' || subject.trim().length === 0 || !isValidUserRole(role)) {
    throw new UnauthorizedError(INVALID_TOKEN_MESSAGE);
  }

  return {
    sub: subject,
    role,
  };
}
