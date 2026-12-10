import type { NextFunction, Request, Response } from 'express';
import { loginUser, registerUser } from '../services/auth.service';
import { UnauthorizedError } from '../utils/errors';
import type { LoginInput, RegisterInput } from '../validators/auth.validator';

export async function registerController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = req.body as RegisterInput;
    const { user, token } = await registerUser(input);

    res.status(201).json({
      message: 'User registered successfully',
      user,
      token,
    });
  } catch (error) {
    next(error);
  }
}

export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = req.body as LoginInput;
    const { user, token } = await loginUser(input);

    res.status(200).json({
      message: 'Login successful',
      user,
      token,
    });
  } catch (error) {
    next(error);
  }
}

export function getProfileController(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }

  res.status(200).json({
    user: req.user,
  });
}
