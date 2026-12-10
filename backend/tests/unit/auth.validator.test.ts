import { describe, expect, it } from 'vitest';
import { registerSchema } from '../../src/validators/auth.validator';

describe('registerSchema', () => {
  it('accepts valid registration input and normalizes email and name', () => {
    const parsed = registerSchema.parse({
      name: '  Harsh Sharma  ',
      email: '  Harsh.Sharma@Example.COM  ',
      password: 'SecurePassword123',
    });

    expect(parsed).toEqual({
      name: 'Harsh Sharma',
      email: 'harsh.sharma@example.com',
      password: 'SecurePassword123',
    });
  });

  it('does not silently trim or modify valid passwords within 72 UTF-8 bytes', () => {
    const passwordWithSpaces = '  MyPass123!  ';
    const max72Ascii = 'a'.repeat(72);

    expect(
      registerSchema.parse({
        name: 'Harsh',
        email: 'harsh@example.com',
        password: passwordWithSpaces,
      }).password,
    ).toBe(passwordWithSpaces);

    expect(
      registerSchema.parse({
        name: 'Harsh',
        email: 'harsh@example.com',
        password: max72Ascii,
      }).password,
    ).toBe(max72Ascii);
  });

  it('rejects missing or invalid name, email, and password fields', () => {
    expect(() =>
      registerSchema.parse({
        name: '   ',
        email: 'harsh@example.com',
        password: 'SecurePassword123',
      }),
    ).toThrow();

    expect(() =>
      registerSchema.parse({
        name: 'Harsh',
        email: 'not-an-email',
        password: 'SecurePassword123',
      }),
    ).toThrow();

    expect(() =>
      registerSchema.parse({
        name: 'Harsh',
        email: 'harsh@example.com',
        password: 'short7',
      }),
    ).toThrow();
  });

  it('rejects passwords exceeding bcrypt 72-byte UTF-8 input limit', () => {
    const ascii73Bytes = 'a'.repeat(73);
    const multiByte76Bytes = '🔒'.repeat(19); // 19 chars (<=72), 76 UTF-8 bytes (>72)

    expect(() =>
      registerSchema.parse({
        name: 'Harsh',
        email: 'harsh@example.com',
        password: ascii73Bytes,
      }),
    ).toThrow();

    expect(() =>
      registerSchema.parse({
        name: 'Harsh',
        email: 'harsh@example.com',
        password: multiByte76Bytes,
      }),
    ).toThrow();
  });

  it('rejects role injection and unknown extra fields', () => {
    expect(() =>
      registerSchema.parse({
        name: 'Harsh',
        email: 'harsh@example.com',
        password: 'SecurePassword123',
        role: 'ADMIN',
      }),
    ).toThrow();

    expect(() =>
      registerSchema.parse({
        name: 'Harsh',
        email: 'harsh@example.com',
        password: 'SecurePassword123',
        isAdmin: true,
      }),
    ).toThrow();
  });
});
