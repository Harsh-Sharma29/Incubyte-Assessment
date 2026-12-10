import { z } from 'zod';
import {
  isWithinBcryptByteLimit,
  MAX_BCRYPT_PASSWORD_BYTES,
  MIN_PASSWORD_LENGTH,
} from '../utils/password';

const emailSchema = z
  .string({ required_error: 'Email is required' })
  .trim()
  .toLowerCase()
  .min(1, 'Email is required')
  .email('Invalid email address');

export const registerSchema = z
  .object({
    name: z
      .string({ required_error: 'Name is required' })
      .trim()
      .min(1, 'Name is required')
      .max(120, 'Name must be at most 120 characters'),
    email: emailSchema,
    password: z
      .string({ required_error: 'Password is required' })
      .min(
        MIN_PASSWORD_LENGTH,
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
      )
      .refine((value) => value.trim().length > 0, {
        message: 'Password cannot consist only of whitespace',
      })
      .refine(isWithinBcryptByteLimit, {
        message: `Password must not exceed ${MAX_BCRYPT_PASSWORD_BYTES} UTF-8 bytes`,
      }),
  })
  .strict();

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z
      .string({ required_error: 'Password is required' })
      .min(1, 'Password is required'),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
