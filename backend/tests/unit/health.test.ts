import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/database/prisma';

describe('GET /api/health (failure and timeout handling)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns 503 and does not expose database credentials or internal errors when database fails', async () => {
    const leakedSecret = 'UltraSecretDbPassword456!';
    const internalUrl = `postgresql://postgres:${leakedSecret}@127.0.0.1:5433/event_booking_test`;

    vi.spyOn(prisma, '$queryRaw').mockRejectedValueOnce(
      new Error(`P1001: Can't reach database at ${internalUrl}`),
    );

    const app = createApp();
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      status: 'error',
      database: 'disconnected',
    });

    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain(leakedSecret);
    expect(serialized).not.toContain('postgresql://');
    expect(serialized).not.toContain('P1001');
  });

  it('returns 503 promptly when the database health check exceeds timeout', async () => {
    vi.spyOn(prisma, '$queryRaw').mockImplementationOnce(
      (() => new Promise(() => undefined)) as unknown as typeof prisma.$queryRaw,
    );

    const app = createApp({ healthCheckTimeoutMs: 50 });
    const startedAt = Date.now();
    const res = await request(app).get('/api/health');
    const elapsedMs = Date.now() - startedAt;

    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      status: 'error',
      database: 'disconnected',
    });
    expect(elapsedMs).toBeLessThan(1000);
  });
});
