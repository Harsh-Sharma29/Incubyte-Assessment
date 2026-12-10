import bcrypt from 'bcrypt';
import { ValidationError } from './errors';

export const BCRYPT_SALT_ROUNDS = 12;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_BCRYPT_PASSWORD_BYTES = 72;

export function isWithinBcryptByteLimit(password: string): boolean {
  return Buffer.byteLength(password, 'utf8') <= MAX_BCRYPT_PASSWORD_BYTES;
}

export async function hashPassword(plainPassword: string): Promise<string> {
  if (!isWithinBcryptByteLimit(plainPassword)) {
    throw new ValidationError('Password validation failed', [
      {
        field: 'password',
        message: `Password must not exceed ${MAX_BCRYPT_PASSWORD_BYTES} UTF-8 bytes`,
      },
    ]);
  }

  return bcrypt.hash(plainPassword, BCRYPT_SALT_ROUNDS);
}

export async function verifyPassword(
  plainPassword: string,
  passwordHash: string,
): Promise<boolean> {
  if (!isWithinBcryptByteLimit(plainPassword)) {
    return false;
  }

  return bcrypt.compare(plainPassword, passwordHash);
}
