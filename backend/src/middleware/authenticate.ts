import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../database/prisma';
import { safeUserSelect } from '../services/auth.service';
import { UnauthorizedError } from '../utils/errors';
import { verifyAccessToken } from '../utils/jwt';

function extractBearerToken(authorizationHeader: string | undefined): string {
  if (!authorizationHeader) {
    throw new UnauthorizedError('Authentication required');
  }

  const parts = authorizationHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
    throw new UnauthorizedError('Invalid authorization header format');
  }

  return parts[1];
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = extractBearerToken(req.headers.authorization);
    const payload = verifyAccessToken(token);

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: safeUserSelect,
    });

    if (!user) {
      throw new UnauthorizedError('Authentication required');
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}
