import { Prisma } from '@prisma/client';
import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { errorHandler, notFoundHandler } from '../../src/middleware/errorHandler';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../src/utils/errors';

function buildTestApp() {
  const app = express();
  app.use(express.json());

  app.get('/conflict', (_req, _res, next) => {
    next(new ConflictError('Not enough seats available', 'INSUFFICIENT_SEATS'));
  });

  app.get('/not-found', (_req, _res, next) => {
    next(new NotFoundError('Event not found'));
  });

  app.get('/unauthorized', (_req, _res, next) => {
    next(new UnauthorizedError('Invalid or missing token'));
  });

  app.get('/forbidden', (_req, _res, next) => {
    next(new ForbiddenError('Insufficient permissions'));
  });

  app.get('/validation-custom', (_req, _res, next) => {
    next(
      new ValidationError('Invalid payload', [{ field: 'tickets', message: 'Must be >= 1' }]),
    );
  });

  app.get('/zod-error', (_req, _res, next) => {
    const schema = z.object({
      email: z.string().email(),
      tickets: z.number().int().min(1),
    });

    try {
      schema.parse({ email: 'not-an-email', tickets: 0 });
    } catch (err) {
      next(err);
    }
  });

  app.get('/prisma-p2002', (_req, _res, next) => {
    next(
      new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed on the fields: (`email`) with value user@example.com',
        {
          code: 'P2002',
          clientVersion: '6.19.3',
          meta: { target: ['email'] },
        },
      ),
    );
  });

  app.get('/prisma-p2025', (_req, _res, next) => {
    next(
      new Prisma.PrismaClientKnownRequestError('An operation failed because it depends on records not found.', {
        code: 'P2025',
        clientVersion: '6.19.3',
      }),
    );
  });

  app.get('/unexpected-secret-leak', (_req, _res, next) => {
    next(
      new Error(
        'Connection failed for postgresql://postgres:SuperSecretPass99@127.0.0.1:5432/prod_db with JWT_SECRET=top-secret-signing-key',
      ),
    );
  });

  app.post('/json-body', (req, res) => {
    res.json({ ok: true, body: req.body });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

describe('Centralized error-handling middleware', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
  });

  it('formats custom AppError instances with consistent JSON structure', async () => {
    const app = buildTestApp();

    const conflictRes = await request(app).get('/conflict');
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body).toEqual({
      error: {
        code: 'INSUFFICIENT_SEATS',
        message: 'Not enough seats available',
        details: [],
      },
    });

    const notFoundRes = await request(app).get('/not-found');
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Event not found',
        details: [],
      },
    });

    const unauthorizedRes = await request(app).get('/unauthorized');
    expect(unauthorizedRes.status).toBe(401);
    expect(unauthorizedRes.body.error.code).toBe('UNAUTHORIZED');

    const forbiddenRes = await request(app).get('/forbidden');
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.error.code).toBe('FORBIDDEN');

    const validationRes = await request(app).get('/validation-custom');
    expect(validationRes.status).toBe(400);
    expect(validationRes.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid payload',
        details: [{ field: 'tickets', message: 'Must be >= 1' }],
      },
    });
  });

  it('handles Zod validation errors with 400 and structured details', async () => {
    const app = buildTestApp();
    const res = await request(app).get('/zod-error');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toBeTruthy();
    expect(Array.isArray(res.body.error.details)).toBe(true);
    expect(res.body.error.details.length).toBeGreaterThanOrEqual(2);
  });

  it('handles Prisma P2002 unique constraint errors as 409 without leaking raw query details', async () => {
    const app = buildTestApp();
    const res = await request(app).get('/prisma-p2002');

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: {
        code: 'CONFLICT',
        message: expect.any(String),
        details: [],
      },
    });
    expect(JSON.stringify(res.body)).not.toContain('user@example.com');
  });

  it('handles Prisma P2025 record-not-found errors as 404 without leaking internals', async () => {
    const app = buildTestApp();
    const res = await request(app).get('/prisma-p2025');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: expect.any(String),
        details: [],
      },
    });
  });

  it('returns 500 for unexpected errors without exposing stack traces, DB credentials, or secrets', async () => {
    const app = buildTestApp();

    for (const env of ['test', 'production']) {
      process.env.NODE_ENV = env;
      const res = await request(app).get('/unexpected-secret-leak');

      expect(res.status).toBe(500);
      expect(res.body).toEqual({
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'An unexpected error occurred',
          details: [],
        },
      });

      const rawBody = JSON.stringify(res.body);
      expect(rawBody).not.toContain('postgresql://');
      expect(rawBody).not.toContain('SuperSecretPass99');
      expect(rawBody).not.toContain('top-secret-signing-key');
      expect(rawBody).not.toContain('errorHandler.test.ts');
    }
  });

  it('returns 400 with consistent JSON structure for malformed JSON bodies', async () => {
    const app = buildTestApp();
    const res = await request(app)
      .post('/json-body')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
    expect(res.body.error.details).toEqual([]);
  });

  it('returns 404 JSON error response for unknown routes', async () => {
    const app = buildTestApp();
    const res = await request(app).get('/api/non-existent-endpoint');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: expect.stringMatching(/not found/i),
        details: [],
      },
    });
  });
});
