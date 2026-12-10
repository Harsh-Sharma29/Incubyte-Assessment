import { UserRole } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { disconnectPrisma, prisma } from '../../src/database/prisma';
import { signAccessToken } from '../../src/utils/jwt';
import { hashPassword } from '../../src/utils/password';
import { assertTestDatabaseUrl, resetTestDatabase } from '../helpers/db';

describe('GET /api/auth/me (PostgreSQL integration)', () => {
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

  it('returns HTTP 401 when unauthenticated or using an invalid token', async () => {
    const missingHeaderRes = await request(app).get('/api/auth/me');
    expect(missingHeaderRes.status).toBe(401);
    expect(missingHeaderRes.body.error.code).toBe('UNAUTHORIZED');

    const badTokenRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(badTokenRes.status).toBe(401);
    expect(badTokenRes.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns HTTP 401 when the authenticated user no longer exists in PostgreSQL', async () => {
    const passwordHash = await hashPassword('SecurePassword123');
    const user = await prisma.user.create({
      data: {
        name: 'Deleted User',
        email: 'deleted-me@example.com',
        passwordHash,
        role: UserRole.USER,
      },
    });
    const token = signAccessToken({ sub: user.id, role: UserRole.USER });

    await prisma.user.delete({ where: { id: user.id } });

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns HTTP 200 with safe user profile for USER without exposing passwordHash', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Harsh Sharma',
      email: 'harsh@example.com',
      password: 'SecurePassword123',
    });
    expect(regRes.status).toBe(201);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${regRes.body.token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body).toEqual({
      user: {
        id: regRes.body.user.id,
        name: 'Harsh Sharma',
        email: 'harsh@example.com',
        role: 'USER',
      },
    });
    expect(meRes.body.user).not.toHaveProperty('password');
    expect(meRes.body.user).not.toHaveProperty('passwordHash');
  });

  it('returns current database role for ADMIN and reflects live database role updates', async () => {
    const passwordHash = await hashPassword('AdminPassword123!');
    const admin = await prisma.user.create({
      data: {
        name: 'Admin Fixture',
        email: 'admin-me@example.com',
        passwordHash,
        role: UserRole.ADMIN,
      },
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'admin-me@example.com',
      password: 'AdminPassword123!',
    });
    expect(loginRes.status).toBe(200);

    const adminMeRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.token}`);

    expect(adminMeRes.status).toBe(200);
    expect(adminMeRes.body.user.role).toBe('ADMIN');
    expect(adminMeRes.body.user).not.toHaveProperty('passwordHash');

    await prisma.user.update({
      where: { id: admin.id },
      data: { role: UserRole.USER },
    });

    const updatedMeRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.token}`);

    expect(updatedMeRes.status).toBe(200);
    expect(updatedMeRes.body.user.role).toBe('USER');
  });
});
