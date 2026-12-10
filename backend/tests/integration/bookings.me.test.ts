import { BookingStatus, UserRole } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { disconnectPrisma, prisma } from '../../src/database/prisma';
import { signAccessToken } from '../../src/utils/jwt';
import { hashPassword } from '../../src/utils/password';
import { assertTestDatabaseUrl, resetTestDatabase } from '../helpers/db';

describe('GET /api/bookings/me (PostgreSQL integration)', () => {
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

  async function createUserAndToken(role: UserRole, email: string) {
    const passwordHash = await hashPassword('SecurePassword123');
    const user = await prisma.user.create({
      data: {
        name: `${role} User`,
        email,
        passwordHash,
        role,
      },
    });
    const token = signAccessToken({ sub: user.id, role: user.role });
    return { user, token };
  }

  async function createEventRecord(
    createdById: string,
    overrides: Partial<{
      eventCode: string;
      name: string;
      venue: string;
      category: string;
      startsAt: Date;
      ticketPriceCents: number;
      totalSeats: number;
      availableSeats: number;
      deletedAt: Date | null;
    }> = {},
  ) {
    return prisma.event.create({
      data: {
        eventCode: overrides.eventCode ?? `HIST-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        name: overrides.name ?? 'AI Conference',
        venue: overrides.venue ?? 'Delhi Convention Center',
        category: overrides.category ?? 'conference',
        startsAt: overrides.startsAt ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        ticketPriceCents: overrides.ticketPriceCents ?? 150000,
        totalSeats: overrides.totalSeats ?? 100,
        availableSeats: overrides.availableSeats ?? 100,
        deletedAt: overrides.deletedAt ?? null,
        createdById,
      },
    });
  }

  it('requires authentication and returns empty array when authenticated user has no bookings', async () => {
    const unauthRes = await request(app).get('/api/bookings/me');
    expect(unauthRes.status).toBe(401);

    const { token } = await createUserAndToken(UserRole.USER, 'empty@bookings.test');
    const res = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ bookings: [] });
  });

  it('returns only the authenticated user bookings with full event info and excludes passwordHash', async () => {
    const { user: admin } = await createUserAndToken(UserRole.ADMIN, 'admin@bookings.test');
    const { user: userOne, token: tokenOne } = await createUserAndToken(
      UserRole.USER,
      'user1@bookings.test',
    );
    const { user: userTwo, token: tokenTwo } = await createUserAndToken(
      UserRole.USER,
      'user2@bookings.test',
    );

    const event = await createEventRecord(admin.id, {
      eventCode: 'TECH2027',
      name: 'AI Conference',
      venue: 'Delhi',
      category: 'conference',
      ticketPriceCents: 150000,
    });

    const userOneBooking = await prisma.booking.create({
      data: {
        userId: userOne.id,
        eventId: event.id,
        tickets: 2,
        ticketPriceCents: 150000,
        totalPriceCents: 300000,
        status: BookingStatus.CONFIRMED,
        bookedAt: new Date('2026-12-01T10:00:00.000Z'),
        cancelledAt: null,
      },
    });

    const userTwoBooking = await prisma.booking.create({
      data: {
        userId: userTwo.id,
        eventId: event.id,
        tickets: 3,
        ticketPriceCents: 150000,
        totalPriceCents: 450000,
        status: BookingStatus.CONFIRMED,
        bookedAt: new Date('2026-12-01T11:00:00.000Z'),
        cancelledAt: null,
      },
    });

    const resOne = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${tokenOne}`);

    expect(resOne.status).toBe(200);
    expect(resOne.body.bookings).toHaveLength(1);
    expect(resOne.body.bookings[0]).toEqual({
      id: userOneBooking.id,
      eventId: event.id,
      tickets: 2,
      ticketPriceCents: 150000,
      totalPriceCents: 300000,
      bookedAt: userOneBooking.bookedAt.toISOString(),
      status: BookingStatus.CONFIRMED,
      cancelledAt: null,
      event: {
        eventCode: 'TECH2027',
        name: 'AI Conference',
        venue: 'Delhi',
        category: 'conference',
        startsAt: event.startsAt.toISOString(),
      },
    });

    const serialized = JSON.stringify(resOne.body);
    expect(serialized).not.toContain('passwordHash');
    expect(serialized).not.toContain(userTwoBooking.id);

    const resTwo = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${tokenTwo}`);

    expect(resTwo.status).toBe(200);
    expect(resTwo.body.bookings).toHaveLength(1);
    expect(resTwo.body.bookings[0].id).toBe(userTwoBooking.id);
  });

  it('includes both confirmed and cancelled bookings and preserves historical price snapshots and soft-deleted event metadata', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      UserRole.ADMIN,
      'admin-hist@bookings.test',
    );
    const { token: userToken } = await createUserAndToken(UserRole.USER, 'hist@bookings.test');

    const event = await createEventRecord(admin.id, {
      eventCode: 'HIST2027',
      name: 'Historic Jazz Night',
      venue: 'Blue Note Hall',
      category: 'Music',
      ticketPriceCents: 5000,
      totalSeats: 20,
      availableSeats: 20,
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(bookRes.status).toBe(201);

    const cancelBookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(cancelBookRes.status).toBe(201);

    await prisma.booking.update({
      where: { id: cancelBookRes.body.booking.id as string },
      data: {
        status: BookingStatus.CANCELLED,
        cancelledAt: new Date('2026-12-02T12:00:00.000Z'),
      },
    });

    const updateRes = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'HIST2027',
        name: 'Historic Jazz Night',
        venue: 'Blue Note Hall',
        category: 'Music',
        startsAt: event.startsAt.toISOString(),
        ticketPriceCents: 12000,
      });
    expect(updateRes.status).toBe(200);

    const deleteRes = await request(app)
      .delete(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(200);

    const historyRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);

    expect(historyRes.status).toBe(200);
    expect(historyRes.body.bookings).toHaveLength(2);

    const confirmed = historyRes.body.bookings.find(
      (b: { id: string }) => b.id === bookRes.body.booking.id,
    );
    const cancelled = historyRes.body.bookings.find(
      (b: { id: string }) => b.id === cancelBookRes.body.booking.id,
    );

    expect(confirmed).toMatchObject({
      status: BookingStatus.CONFIRMED,
      cancelledAt: null,
      ticketPriceCents: 5000,
      totalPriceCents: 10000,
      event: {
        eventCode: 'HIST2027',
        name: 'Historic Jazz Night',
        venue: 'Blue Note Hall',
        category: 'Music',
      },
    });

    expect(cancelled).toMatchObject({
      status: BookingStatus.CANCELLED,
      ticketPriceCents: 5000,
      totalPriceCents: 5000,
      event: {
        eventCode: 'HIST2027',
        name: 'Historic Jazz Night',
      },
    });
    expect(cancelled.cancelledAt).toBe('2026-12-02T12:00:00.000Z');
  });

  it('orders bookings deterministically by bookedAt DESC and then id ASC for identical timestamps', async () => {
    const { user: admin } = await createUserAndToken(UserRole.ADMIN, 'admin-order@bookings.test');
    const { user, token } = await createUserAndToken(UserRole.USER, 'order@bookings.test');

    const event = await createEventRecord(admin.id, {
      eventCode: 'ORDER2027',
    });

    const olderTime = new Date('2026-12-01T09:00:00.000Z');
    const newerTime = new Date('2026-12-01T12:00:00.000Z');

    const bOlder = await prisma.booking.create({
      data: {
        id: '11111111-1111-4111-8111-111111111111',
        userId: user.id,
        eventId: event.id,
        tickets: 1,
        ticketPriceCents: 150000,
        totalPriceCents: 150000,
        status: BookingStatus.CONFIRMED,
        bookedAt: olderTime,
        cancelledAt: null,
      },
    });

    const bNewerHighId = await prisma.booking.create({
      data: {
        id: '99999999-9999-4999-8999-999999999999',
        userId: user.id,
        eventId: event.id,
        tickets: 1,
        ticketPriceCents: 150000,
        totalPriceCents: 150000,
        status: BookingStatus.CONFIRMED,
        bookedAt: newerTime,
        cancelledAt: null,
      },
    });

    const bNewerLowId = await prisma.booking.create({
      data: {
        id: '22222222-2222-4222-8222-222222222222',
        userId: user.id,
        eventId: event.id,
        tickets: 1,
        ticketPriceCents: 150000,
        totalPriceCents: 150000,
        status: BookingStatus.CONFIRMED,
        bookedAt: newerTime,
        cancelledAt: null,
      },
    });

    const res = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.bookings.map((b: { id: string }) => b.id)).toEqual([
      bNewerLowId.id,
      bNewerHighId.id,
      bOlder.id,
    ]);
  });
});
