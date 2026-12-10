import type { UserRole } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { parseEnv } from '../config/env';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
}

export function signAccessToken(payload: AccessTokenPayload): string {
  const env = parseEnv();

  return jwt.sign({ role: payload.role }, env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: payload.sub,
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}
