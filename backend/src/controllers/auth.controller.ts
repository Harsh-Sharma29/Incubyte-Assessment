import type { NextFunction, Request, Response } from 'express';
import { registerUser } from '../services/auth.service';
import type { RegisterInput } from '../validators/auth.validator';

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
