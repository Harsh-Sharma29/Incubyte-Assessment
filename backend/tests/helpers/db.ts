import { prisma } from '../../src/database/prisma';

export function assertTestDatabaseUrl(databaseUrl: string | undefined): string {
  if (!databaseUrl) {
    throw new Error(
      'DATABASE_URL is not configured for tests. Create backend/.env.test from .env.test.example.',
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    throw new Error('DATABASE_URL is not a valid database connection URL.');
  }

  const dbName = parsed.pathname.replace(/^\//, '');
  if (!dbName || !dbName.toLowerCase().endsWith('_test')) {
    throw new Error(
      `Refusing to run destructive test helpers against non-test database "${dbName || '(empty)'}". Expected database name ending with "_test".`,
    );
  }

  return databaseUrl;
}

export async function resetTestDatabase(): Promise<void> {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error(
      `Refusing to truncate database outside NODE_ENV=test (got ${process.env.NODE_ENV ?? 'undefined'}).`,
    );
  }
  assertTestDatabaseUrl(process.env.DATABASE_URL);
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE;',
  );
}
