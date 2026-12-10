import { UserRole } from '@prisma/client';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { disconnectPrisma, prisma } from '../../src/database/prisma';
import { hashPassword } from '../../src/utils/password';
import { assertTestDatabaseUrl, resetTestDatabase } from '../helpers/db';

describe('POST /api/auth/login (PostgreSQL integration)', () => {
  const app = createApp();

  beforeAll(() => {
    assertTestDatabaseUrl(process.env.DATABASE_URL);
  });

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await resetTestDatabase();
    await disconnectPrisma();
  });

  async function createAdminFixture(
    email = 'admin-fixture@example.com',
    password = 'AdminPassword123!',
  ) {
    const passwordHash = await hashPassword(password);
    return prisma.user.create({
      data: {
        name: 'Test Admin',
        email,
        passwordHash,
        role: UserRole.ADMIN,
      },
    });
  }

  it('logs in a registered USER with correct credentials and returns 200 with safe DTO and valid JWT', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Harsh Sharma',
      email: 'harsh@example.com',
      password: 'SecurePassword123',
    });
    expect(regRes.status).toBe(201);

    const beforeDbUser = await prisma.user.findUniqueOrThrow({
      where: { email: 'harsh@example.com' },
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'harsh@example.com',
      password: 'SecurePassword123',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body).toEqual({
      message: 'Login successful',
      user: {
        id: beforeDbUser.id,
        name: 'Harsh Sharma',
        email: 'harsh@example.com',
        role: 'USER',
      },
      token: expect.any(String),
    });

    expect(loginRes.body.user).not.toHaveProperty('password');
    expect(loginRes.body.user).not.toHaveProperty('passwordHash');
    expect(JSON.stringify(loginRes.body)).not.toContain('SecurePassword123');

    const decoded = jwt.verify(loginRes.body.token, process.env.JWT_SECRET!, {
      algorithms: ['HS256'],
    }) as jwt.JwtPayload;
    expect(decoded.sub).toBe(beforeDbUser.id);
    expect(decoded.role).toBe('USER');

    const afterDbUser = await prisma.user.findUniqueOrThrow({
      where: { id: beforeDbUser.id },
    });
    expect(afterDbUser.passwordHash).toBe(beforeDbUser.passwordHash);
    expect(await prisma.user.count()).toBe(1);
  });

  it('logs in an ADMIN test-fixture account and returns ADMIN role in DTO and JWT', async () => {
    const admin = await createAdminFixture('admin@test.local', 'AdminStrongPass123!');

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'admin@test.local',
      password: 'AdminStrongPass123!',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body).toEqual({
      message: 'Login successful',
      user: {
        id: admin.id,
        name: 'Test Admin',
        email: 'admin@test.local',
        role: 'ADMIN',
      },
      token: expect.any(String),
    });

    const decoded = jwt.verify(loginRes.body.token, process.env.JWT_SECRET!, {
      algorithms: ['HS256'],
    }) as jwt.JwtPayload;
    expect(decoded.sub).toBe(admin.id);
    expect(decoded.role).toBe('ADMIN');
  });

  it('normalizes email during login without trimming password', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Space Password User',
      email: 'normalized@example.com',
      password: '  SpacePass123  ',
    });

    const validRes = await request(app).post('/api/auth/login').send({
      email: '  NORMALIZED@Example.COM  ',
      password: '  SpacePass123  ',
    });
    expect(validRes.status).toBe(200);
    expect(validRes.body.user.email).toBe('normalized@example.com');

    const trimmedPassRes = await request(app).post('/api/auth/login').send({
      email: 'normalized@example.com',
      password: 'SpacePass123',
    });
    expect(trimmedPassRes.status).toBe(401);
  });

  it('rejects incorrect password and unknown email with identical generic HTTP 401 responses', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Existing User',
      email: 'existing@example.com',
      password: 'SecurePassword123',
    });

    const wrongPassRes = await request(app).post('/api/auth/login').send({
      email: 'existing@example.com',
      password: 'WrongPassword999',
    });

    const unknownEmailRes = await request(app).post('/api/auth/login').send({
      email: 'does-not-exist@example.com',
      password: 'SecurePassword123',
    });

    expect(wrongPassRes.status).toBe(401);
    expect(unknownEmailRes.status).toBe(401);
    expect(wrongPassRes.body).toEqual({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid email or password',
        details: [],
      },
    });
    expect(unknownEmailRes.body).toEqual(wrongPassRes.body);
    expect(await prisma.user.count()).toBe(1);
  });

  it('returns HTTP 400 for malformed login requests and keeps registration working', async () => {
    const invalidEmailRes = await request(app).post('/api/auth/login').send({
      email: 'bad-email',
      password: 'SecurePassword123',
    });
    expect(invalidEmailRes.status).toBe(400);
    expect(invalidEmailRes.body.error.code).toBe('VALIDATION_ERROR');

    const emptyPasswordRes = await request(app).post('/api/auth/login').send({
      email: 'user@example.com',
      password: '',
    });
    expect(emptyPasswordRes.status).toBe(400);
    expect(emptyPasswordRes.body.error.code).toBe('VALIDATION_ERROR');

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Still Works',
      email: 'still-works@example.com',
      password: 'SecurePassword123',
    });
    expect(regRes.status).toBe(201);
  });
});
