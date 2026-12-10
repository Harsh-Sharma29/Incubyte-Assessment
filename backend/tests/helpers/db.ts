import { prisma } from '../../src/database/prisma';

export function assertTestDatabaseUrl(databaseUrl: string | undefined): string {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not configured for tests. Create backend/.env.test from .env.test.example.');
  }

  if (!databaseUrl.includes('test')) {
    throw new Error(
      `Refusing to run destructive test helpers against non-test database: ${databaseUrl}`,
    );
  }

  return databaseUrl;
}

export async function resetTestDatabase(): Promise<void> {
  assertTestDatabaseUrl(process.env.DATABASE_URL);
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE;',
  );
}
