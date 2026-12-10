import { Prisma, UserRole } from '@prisma/client';
import { prisma } from '../database/prisma';
import { ConflictError, UnauthorizedError } from '../utils/errors';
import { signAccessToken } from '../utils/jwt';
import { hashPassword, verifyPassword } from '../utils/password';
import type { LoginInput, RegisterInput } from '../validators/auth.validator';

export interface AuthenticatedUserDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResult {
  user: AuthenticatedUserDto;
  token: string;
}

export type RegisterResult = AuthResult;
export type LoginResult = AuthResult;

export const safeUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
} as const;

const DUPLICATE_EMAIL_MESSAGE = 'An account with this email already exists';
const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password';

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function registerUser(input: RegisterInput): Promise<RegisterResult> {
  const normalizedEmail = normalizeEmail(input.email);

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  if (existingUser) {
    throw new ConflictError(DUPLICATE_EMAIL_MESSAGE);
  }

  const passwordHash = await hashPassword(input.password);

  let user: AuthenticatedUserDto;
  try {
    user = await prisma.user.create({
      data: {
        name: input.name,
        email: normalizedEmail,
        passwordHash,
        role: UserRole.USER,
      },
      select: safeUserSelect,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictError(DUPLICATE_EMAIL_MESSAGE);
    }
    throw error;
  }

  const token = signAccessToken({ sub: user.id, role: user.role });

  return { user, token };
}

export async function loginUser(input: LoginInput): Promise<LoginResult> {
  const normalizedEmail = normalizeEmail(input.email);

  const userRecord = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: {
      ...safeUserSelect,
      passwordHash: true,
    },
  });

  if (!userRecord) {
    throw new UnauthorizedError(INVALID_CREDENTIALS_MESSAGE);
  }

  const isPasswordValid = await verifyPassword(input.password, userRecord.passwordHash);
  if (!isPasswordValid) {
    throw new UnauthorizedError(INVALID_CREDENTIALS_MESSAGE);
  }

  const user: AuthenticatedUserDto = {
    id: userRecord.id,
    name: userRecord.name,
    email: userRecord.email,
    role: userRecord.role,
  };

  const token = signAccessToken({ sub: user.id, role: user.role });

  return { user, token };
}
