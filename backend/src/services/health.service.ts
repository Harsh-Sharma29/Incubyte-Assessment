import { prisma } from '../database/prisma';

export const DEFAULT_HEALTH_CHECK_TIMEOUT_MS = 3000;

export interface HealthStatus {
  status: 'ok' | 'error';
  database: 'connected' | 'disconnected';
}

export async function checkDatabaseHealth(
  timeoutMs = DEFAULT_HEALTH_CHECK_TIMEOUT_MS,
): Promise<HealthStatus> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const queryPromise = Promise.resolve().then(() => prisma.$queryRaw`SELECT 1`);
  // Prevent unhandled rejection if timeout settles before the database query rejects.
  queryPromise.catch(() => undefined);

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('Database health check timed out'));
    }, timeoutMs);
  });

  try {
    await Promise.race([queryPromise, timeoutPromise]);
    return {
      status: 'ok',
      database: 'connected',
    };
  } catch {
    return {
      status: 'error',
      database: 'disconnected',
    };
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}
