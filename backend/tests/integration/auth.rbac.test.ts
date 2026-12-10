import { UserRole } from '@prisma/client';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { disconnectPrisma, prisma } from '../../src/database/prisma';
import { authenticate } from '../../src/middleware/authenticate';
import { authorizeRole } from '../../src/middleware/authorizeRole';
import { errorHandler, notFoundHandler } from '../../src/middleware/errorHandler';
import { createAuthRouter } from '../../src/routes/auth.routes';
import { signAccessToken } from '../../src/utils/jwt';
import { hashPassword } from '../../src/utils/password';
import { assertTestDatabaseUrl, resetTestDatabase } from '../helpers/db';

function createRbacTestHarness() {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', createAuthRouter());

  app.get('/__test__/protected', authenticate, (req, res) => {
    res.status(200).json({ user: req.user });
  });

  app.get(
    '/__test__/admin-only',
    authenticate,
    authorizeRole(UserRole.ADMIN),
    (req, res) => {
      res.status(200).json({ message: 'Admin access granted', user: req.user });
    },
  );

  app.get(
    '/__test__/multi-role',
    authenticate,
    authorizeRole(UserRole.USER, UserRole.ADMIN),
    (req, res) => {
      res.status(200).json({ user: req.user });
    },
  );

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

describe('Authentication and RBAC middleware (PostgreSQL integration)', () => {
  const app = createRbacTestHarness();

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

  async function createUserFixture(role: UserRole, email: string) {
    const passwordHash = await hashPassword('SecurePassword123');
    return prisma.user.create({
      data: {
        name: `${role} Fixture`,
        email,
        passwordHash,
        role,
      },
    });
  }

  it('rejects unauthenticated requests with HTTP 401', async () => {
    const res = await request(app).get('/__test__/protected');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('allows valid USER token on protected route and rejects USER from ADMIN-only route with HTTP 403', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'user@example.com',
      password: 'SecurePassword123',
    });
    expect(regRes.status).toBe(201);

    const userToken = regRes.body.token as string;

    const protectedRes = await request(app)
      .get('/__test__/protected')
      .set('Authorization', `Bearer ${userToken}`);
    expect(protectedRes.status).toBe(200);
    expect(protectedRes.body.user).toEqual({
      id: regRes.body.user.id,
      name: 'Regular User',
      email: 'user@example.com',
      role: 'USER',
    });
    expect(protectedRes.body.user).not.toHaveProperty('passwordHash');

    const adminOnlyRes = await request(app)
      .get('/__test__/admin-only')
      .set('Authorization', `Bearer ${userToken}`);
    expect(adminOnlyRes.status).toBe(403);
    expect(adminOnlyRes.body.error.code).toBe('FORBIDDEN');

    const multiRoleRes = await request(app)
      .get('/__test__/multi-role')
      .set('Authorization', `Bearer ${userToken}`);
    expect(multiRoleRes.status).toBe(200);
  });

  it('allows valid ADMIN test-fixture token on ADMIN-only route', async () => {
    await createUserFixture(UserRole.ADMIN, 'admin-fixture@example.com');

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'admin-fixture@example.com',
      password: 'SecurePassword123',
    });
    expect(loginRes.status).toBe(200);

    const adminRes = await request(app)
      .get('/__test__/admin-only')
      .set('Authorization', `Bearer ${loginRes.body.token}`);

    expect(adminRes.status).toBe(200);
    expect(adminRes.body.message).toBe('Admin access granted');
    expect(adminRes.body.user.role).toBe('ADMIN');
  });

  it('rejects valid JWT with HTTP 401 after the user is deleted from PostgreSQL', async () => {
    const user = await createUserFixture(UserRole.USER, 'deleted-user@example.com');
    const token = signAccessToken({ sub: user.id, role: UserRole.USER });

    await prisma.user.delete({ where: { id: user.id } });

    const res = await request(app)
      .get('/__test__/protected')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('denies ADMIN access when JWT claims ADMIN role for a database USER', async () => {
    const user = await createUserFixture(UserRole.USER, 'tampered-claim@example.com');
    const forgedRoleToken = signAccessToken({ sub: user.id, role: UserRole.ADMIN });

    const adminRes = await request(app)
      .get('/__test__/admin-only')
      .set('Authorization', `Bearer ${forgedRoleToken}`);

    expect(adminRes.status).toBe(403);
    expect(adminRes.body.error.code).toBe('FORBIDDEN');

    const protectedRes = await request(app)
      .get('/__test__/protected')
      .set('Authorization', `Bearer ${forgedRoleToken}`);
    expect(protectedRes.status).toBe(200);
    expect(protectedRes.body.user.role).toBe('USER');
  });

  it('revokes ADMIN access immediately when database role changes from ADMIN to USER after token issuance', async () => {
    const admin = await createUserFixture(UserRole.ADMIN, 'demoted-admin@example.com');

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'demoted-admin@example.com',
      password: 'SecurePassword123',
    });
    expect(loginRes.status).toBe(200);
    const oldAdminToken = loginRes.body.token as string;

    const beforeDemotion = await request(app)
      .get('/__test__/admin-only')
      .set('Authorization', `Bearer ${oldAdminToken}`);
    expect(beforeDemotion.status).toBe(200);

    await prisma.user.update({
      where: { id: admin.id },
      data: { role: UserRole.USER },
    });

    const afterDemotion = await request(app)
      .get('/__test__/admin-only')
      .set('Authorization', `Bearer ${oldAdminToken}`);
    expect(afterDemotion.status).toBe(403);
    expect(afterDemotion.body.error.code).toBe('FORBIDDEN');
  });
});
