import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { disconnectPrisma, prisma } from '../../src/database/prisma';
import { assertTestDatabaseUrl, resetTestDatabase } from '../helpers/db';

describe('POST /api/auth/register (PostgreSQL integration)', () => {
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

  it('registers a new USER, returns 201 with user DTO and valid JWT, and hashes password with bcrypt cost 12', async () => {
    const payload = {
      name: 'Harsh Sharma',
      email: 'harsh@example.com',
      password: 'SecurePassword123',
    };

    const res = await request(app).post('/api/auth/register').send(payload);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      message: 'User registered successfully',
      user: {
        id: expect.any(String),
        name: 'Harsh Sharma',
        email: 'harsh@example.com',
        role: 'USER',
      },
      token: expect.any(String),
    });

    expect(res.body.user).not.toHaveProperty('password');
    expect(res.body.user).not.toHaveProperty('passwordHash');
    expect(JSON.stringify(res.body)).not.toContain('SecurePassword123');

    const jwtSecret = process.env.JWT_SECRET!;
    const decoded = jwt.verify(res.body.token, jwtSecret) as jwt.JwtPayload;
    expect(decoded.sub).toBe(res.body.user.id);
    expect(decoded.role).toBe('USER');

    const dbUser = await prisma.user.findUnique({
      where: { email: 'harsh@example.com' },
    });
    expect(dbUser).not.toBeNull();
    expect(dbUser!.role).toBe('USER');
    expect(dbUser!.passwordHash).not.toBe(payload.password);
    expect(bcrypt.getRounds(dbUser!.passwordHash)).toBe(12);
    await expect(bcrypt.compare(payload.password, dbUser!.passwordHash)).resolves.toBe(true);
  });

  it('normalizes email by trimming whitespace and converting to lowercase', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: '  Harsh Sharma  ',
      email: '  HARSH.Sharma+Event@Example.COM  ',
      password: 'SecurePassword123',
    });

    expect(res.status).toBe(201);
    expect(res.body.user.name).toBe('Harsh Sharma');
    expect(res.body.user.email).toBe('harsh.sharma+event@example.com');

    const dbUser = await prisma.user.findUnique({
      where: { email: 'harsh.sharma+event@example.com' },
    });
    expect(dbUser).not.toBeNull();
  });

  it('rejects duplicate email addresses even with different casing or whitespace', async () => {
    const firstRes = await request(app).post('/api/auth/register').send({
      name: 'First User',
      email: 'duplicate@example.com',
      password: 'SecurePassword123',
    });
    expect(firstRes.status).toBe(201);

    const secondRes = await request(app).post('/api/auth/register').send({
      name: 'Second User',
      email: '  DUPLICATE@example.com  ',
      password: 'AnotherPassword123',
    });

    expect(secondRes.status).toBe(409);
    expect(secondRes.body.error.code).toBe('CONFLICT');
    expect(secondRes.body.error.details).toEqual([]);

    const userCount = await prisma.user.count();
    expect(userCount).toBe(1);
  });

  it('handles concurrent duplicate registrations safely using database uniqueness constraints', async () => {
    const payload = {
      name: 'Race User',
      email: 'race@example.com',
      password: 'SecurePassword123',
    };

    const [resA, resB] = await Promise.all([
      request(app).post('/api/auth/register').send(payload),
      request(app).post('/api/auth/register').send(payload),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const userCount = await prisma.user.count({ where: { email: 'race@example.com' } });
    expect(userCount).toBe(1);
  });

  it('rejects invalid email and missing required fields without creating a user', async () => {
    const invalidEmailRes = await request(app).post('/api/auth/register').send({
      name: 'Harsh Sharma',
      email: 'invalid-email',
      password: 'SecurePassword123',
    });
    expect(invalidEmailRes.status).toBe(400);
    expect(invalidEmailRes.body.error.code).toBe('VALIDATION_ERROR');

    const missingFieldsRes = await request(app).post('/api/auth/register').send({
      email: 'harsh@example.com',
    });
    expect(missingFieldsRes.status).toBe(400);
    expect(missingFieldsRes.body.error.code).toBe('VALIDATION_ERROR');

    expect(await prisma.user.count()).toBe(0);
  });

  it('rejects invalid passwords (too short, blank, or exceeding 72 UTF-8 bytes) without creating a user', async () => {
    const invalidPasswords = ['short7', '        ', 'a'.repeat(73), '🔒'.repeat(19)];

    for (const badPassword of invalidPasswords) {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Harsh Sharma',
        email: 'harsh@example.com',
        password: badPassword,
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }

    expect(await prisma.user.count()).toBe(0);
  });

  it('rejects public ADMIN registration attempts and extra privilege-escalation fields without creating a user', async () => {
    const adminAttempt = await request(app).post('/api/auth/register').send({
      name: 'Malicious Admin',
      email: 'admin-attempt@example.com',
      password: 'SecurePassword123',
      role: 'ADMIN',
    });
    expect(adminAttempt.status).toBe(400);
    expect(adminAttempt.body.error.code).toBe('VALIDATION_ERROR');

    const extraFieldAttempt = await request(app).post('/api/auth/register').send({
      name: 'Escalation Attempt',
      email: 'escalation@example.com',
      password: 'SecurePassword123',
      isAdmin: true,
      permissions: ['ALL'],
    });
    expect(extraFieldAttempt.status).toBe(400);
    expect(extraFieldAttempt.body.error.code).toBe('VALIDATION_ERROR');

    expect(await prisma.user.count()).toBe(0);
  });
});
