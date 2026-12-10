import { z } from 'zod';

function isValidPostgresUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === 'postgresql:' || parsed.protocol === 'postgres:') &&
      parsed.hostname.length > 0 &&
      parsed.pathname.length > 1
    );
  } catch {
    return false;
  }
}

const portSchema = z.preprocess(
  (value) => {
    if (value === undefined) {
      return undefined;
    }
    if (typeof value === 'string' && value.trim() === '') {
      return Number.NaN;
    }
    return Number(value);
  },
  z
    .number({ invalid_type_error: 'PORT must be an integer between 1 and 65535' })
    .int('PORT must be an integer between 1 and 65535')
    .min(1, 'PORT must be between 1 and 65535')
    .max(65535, 'PORT must be between 1 and 65535'),
);

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'], {
      errorMap: () => ({ message: 'NODE_ENV must be one of: development, test, production' }),
    })
    .default('development'),
  PORT: portSchema.default(4000),
  DATABASE_URL: z
    .string({ required_error: 'DATABASE_URL is required' })
    .trim()
    .min(1, 'DATABASE_URL is required')
    .refine(isValidPostgresUrl, {
      message: 'DATABASE_URL must be a valid PostgreSQL connection URL',
    }),
  JWT_SECRET: z
    .string({ required_error: 'JWT_SECRET is required' })
    .refine((value) => value.trim().length >= 32, {
      message: 'JWT_SECRET must be at least 32 characters',
    }),
  JWT_EXPIRES_IN: z.string().trim().min(1).default('1d'),
  CORS_ORIGIN: z.string().trim().min(1).default('http://localhost:5173'),
});

export type AppEnv = z.infer<typeof envSchema>;

export function parseEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const summary = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${summary}`);
  }

  return result.data;
}
