import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { disconnectPrisma } from '../../src/database/prisma';
import { assertTestDatabaseUrl } from '../helpers/db';

describe('GET /api/health (PostgreSQL integration)', () => {
  beforeAll(() => {
    assertTestDatabaseUrl(process.env.DATABASE_URL);
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  it('is publicly accessible and returns 200 when PostgreSQL is connected', async () => {
    const app = createApp();
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/i);
    expect(res.body).toEqual({
      status: 'ok',
      database: 'connected',
    });
  });
});
