import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { loginSchema } from '../../src/validators/auth.validator';

describe('loginSchema', () => {
  it('accepts valid login credentials and normalizes email', () => {
    const parsed = loginSchema.parse({
      email: '  Harsh.Sharma@Example.COM  ',
      password: 'SecurePassword123',
    });

    expect(parsed).toEqual({
      email: 'harsh.sharma@example.com',
      password: 'SecurePassword123',
    });
  });

  it('preserves password without trimming whitespace', () => {
    const passwordWithSpaces = '  MySecretPass123  ';
    const parsed = loginSchema.parse({
      email: 'harsh@example.com',
      password: passwordWithSpaces,
    });

    expect(parsed.password).toBe(passwordWithSpaces);
  });

  it('rejects missing email or missing password', () => {
    expect(() =>
      loginSchema.parse({
        password: 'SecurePassword123',
      }),
    ).toThrow(ZodError);

    expect(() =>
      loginSchema.parse({
        email: 'harsh@example.com',
      }),
    ).toThrow(ZodError);
  });

  it('rejects invalid email formats', () => {
    expect(() =>
      loginSchema.parse({
        email: 'not-an-email',
        password: 'SecurePassword123',
      }),
    ).toThrow(ZodError);

    expect(() =>
      loginSchema.parse({
        email: '   ',
        password: 'SecurePassword123',
      }),
    ).toThrow(ZodError);
  });

  it('rejects empty password and extra unexpected fields', () => {
    expect(() =>
      loginSchema.parse({
        email: 'harsh@example.com',
        password: '',
      }),
    ).toThrow(ZodError);

    expect(() =>
      loginSchema.parse({
        email: 'harsh@example.com',
        password: 'SecurePassword123',
        role: 'ADMIN',
      }),
    ).toThrow(ZodError);
  });
});
