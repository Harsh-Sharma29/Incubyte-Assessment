import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env';

const validBaseEnv: NodeJS.ProcessEnv = {
  NODE_ENV: 'development',
  PORT: '4000',
  DATABASE_URL: 'postgresql://postgres:LocalDevPass123@127.0.0.1:5432/event_booking_dev',
  JWT_SECRET: 'valid-jwt-secret-key-at-least-32-characters-long',
  JWT_EXPIRES_IN: '1d',
  CORS_ORIGIN: 'http://localhost:5173',
};

describe('parseEnv', () => {
  it('parses valid environment variables for development, test, and production', () => {
    for (const nodeEnv of ['development', 'test', 'production'] as const) {
      const parsed = parseEnv({ ...validBaseEnv, NODE_ENV: nodeEnv });
      expect(parsed.NODE_ENV).toBe(nodeEnv);
      expect(parsed.PORT).toBe(4000);
      expect(parsed.DATABASE_URL).toBe(validBaseEnv.DATABASE_URL);
      expect(parsed.JWT_SECRET).toBe(validBaseEnv.JWT_SECRET);
    }
  });

  it('applies safe defaults for optional values when required keys are valid', () => {
    const parsed = parseEnv({
      DATABASE_URL: validBaseEnv.DATABASE_URL,
      JWT_SECRET: validBaseEnv.JWT_SECRET,
    });

    expect(parsed.NODE_ENV).toBe('development');
    expect(parsed.PORT).toBe(4000);
    expect(parsed.JWT_EXPIRES_IN).toBe('1d');
    expect(parsed.CORS_ORIGIN).toBe('http://localhost:5173');
  });

  it('throws a clear error when DATABASE_URL is missing or blank', () => {
    expect(() =>
      parseEnv({
        ...validBaseEnv,
        DATABASE_URL: undefined,
      }),
    ).toThrow(/DATABASE_URL/i);

    expect(() =>
      parseEnv({
        ...validBaseEnv,
        DATABASE_URL: '   ',
      }),
    ).toThrow(/DATABASE_URL/i);
  });

  it('throws a clear error for non-PostgreSQL DATABASE_URL without leaking credentials', () => {
    const leakedPassword = 'SuperSecretDbPassword987!';
    const badUrl = `mysql://admin:${leakedPassword}@127.0.0.1:3306/app`;

    let capturedMessage = '';
    try {
      parseEnv({
        ...validBaseEnv,
        DATABASE_URL: badUrl,
      });
    } catch (error) {
      capturedMessage = error instanceof Error ? error.message : String(error);
    }

    expect(capturedMessage).toMatch(/DATABASE_URL/i);
    expect(capturedMessage).not.toContain(leakedPassword);
    expect(capturedMessage).not.toContain(badUrl);
  });

  it('throws a clear error when JWT_SECRET is missing or too short without leaking secret value', () => {
    expect(() =>
      parseEnv({
        ...validBaseEnv,
        JWT_SECRET: undefined,
      }),
    ).toThrow(/JWT_SECRET/i);

    const shortSecret = 'too-short-secret-value-999';
    let capturedMessage = '';
    try {
      parseEnv({
        ...validBaseEnv,
        JWT_SECRET: shortSecret,
      });
    } catch (error) {
      capturedMessage = error instanceof Error ? error.message : String(error);
    }

    expect(capturedMessage).toMatch(/JWT_SECRET/i);
    expect(capturedMessage).not.toContain(shortSecret);
  });

  it('throws a clear error when PORT is invalid or outside valid TCP port range', () => {
    for (const invalidPort of ['abc', '0', '-1', '65536', '70000', '3.14']) {
      expect(() =>
        parseEnv({
          ...validBaseEnv,
          PORT: invalidPort,
        }),
      ).toThrow(/PORT/i);
    }
  });

  it('throws a clear error for unsupported NODE_ENV values', () => {
    expect(() =>
      parseEnv({
        ...validBaseEnv,
        NODE_ENV: 'staging',
      }),
    ).toThrow(/NODE_ENV/i);
  });
});
