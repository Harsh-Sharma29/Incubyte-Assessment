import { Prisma, UserRole } from '@prisma/client';
import { prisma } from '../database/prisma';
import { ConflictError } from '../utils/errors';
import { signAccessToken } from '../utils/jwt';
import { hashPassword } from '../utils/password';
import type { RegisterInput } from '../validators/auth.validator';

export interface AuthenticatedUserDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface RegisterResult {
  user: AuthenticatedUserDto;
  token: string;
}

const safeUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
} as const;

const DUPLICATE_EMAIL_MESSAGE = 'An account with this email already exists';

export async function registerUser(input: RegisterInput): Promise<RegisterResult> {
  const normalizedEmail = input.email.trim().toLowerCase();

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
