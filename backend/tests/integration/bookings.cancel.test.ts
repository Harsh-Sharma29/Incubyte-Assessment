import { BookingStatus, UserRole } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { disconnectPrisma, prisma } from '../../src/database/prisma';
import { signAccessToken } from '../../src/utils/jwt';
import { hashPassword } from '../../src/utils/password';
import { assertTestDatabaseUrl, resetTestDatabase } from '../helpers/db';

describe('POST /api/bookings/:id/cancel (PostgreSQL integration)', () => {
  const app = createApp();
  const missingBookingId = '550e8400-e29b-41d4-a716-446655440099';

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
      startsAt: Date;
      ticketPriceCents: number;
      totalSeats: number;
      availableSeats: number;
    }> = {},
  ) {
    return prisma.event.create({
      data: {
        eventCode: overrides.eventCode ?? `CNCL-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        name: 'Cancellation Event',
        venue: 'Main Arena',
        category: 'Concert',
        startsAt: overrides.startsAt ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        ticketPriceCents: overrides.ticketPriceCents ?? 2500,
        totalSeats: overrides.totalSeats ?? 20,
        availableSeats: overrides.availableSeats ?? 20,
        createdById,
      },
    });
  }

  it('allows the original booking owner to cancel a confirmed booking, restores seats atomically, and preserves the record', async () => {
    const { user: admin } = await createUserAndToken(UserRole.ADMIN, 'admin@cancel.test');
    const { token: ownerToken } = await createUserAndToken(UserRole.USER, 'owner@cancel.test');

    const event = await createEventRecord(admin.id, {
      totalSeats: 15,
      availableSeats: 15,
      ticketPriceCents: 4000,
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 4 });
    expect(bookRes.status).toBe(201);

    const bookingId = bookRes.body.booking.id as string;

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.message).toBe('Booking cancelled successfully');
    expect(cancelRes.body.booking).toMatchObject({
      id: bookingId,
      eventId: event.id,
      tickets: 4,
      ticketPriceCents: 4000,
      totalPriceCents: 16000,
      status: BookingStatus.CANCELLED,
    });
    expect(typeof cancelRes.body.booking.cancelledAt).toBe('string');
    expect(Number.isNaN(Date.parse(cancelRes.body.booking.cancelledAt as string))).toBe(false);

    const dbBooking = await prisma.booking.findUnique({ where: { id: bookingId } });
    expect(dbBooking).not.toBeNull();
    expect(dbBooking?.status).toBe(BookingStatus.CANCELLED);
    expect(dbBooking?.cancelledAt).not.toBeNull();

    const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(dbEvent?.totalSeats).toBe(15);
    expect(dbEvent?.availableSeats).toBe(15);
  });

  it('rejects unauthenticated requests with 401, invalid UUIDs with 400, and missing bookings with 404', async () => {
    const { token: userToken } = await createUserAndToken(UserRole.USER, 'errors@cancel.test');

    const unauthRes = await request(app).post(`/api/bookings/${missingBookingId}/cancel`);
    expect(unauthRes.status).toBe(401);

    const badIdRes = await request(app)
      .post('/api/bookings/not-a-uuid/cancel')
      .set('Authorization', `Bearer ${userToken}`);
    expect(badIdRes.status).toBe(400);
    expect(badIdRes.body.error.code).toBe('VALIDATION_ERROR');

    const missingRes = await request(app)
      .post(`/api/bookings/${missingBookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(missingRes.status).toBe(404);
  });

  it('enforces strict booking ownership with 403 and forbids ADMIN from cancelling another user booking', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      UserRole.ADMIN,
      'admin-noadminbypass@cancel.test',
    );
    const { token: ownerToken } = await createUserAndToken(
      UserRole.USER,
      'owner-only@cancel.test',
    );
    const { token: otherUserToken } = await createUserAndToken(
      UserRole.USER,
      'intruder@cancel.test',
    );

    const event = await createEventRecord(admin.id, {
      totalSeats: 10,
      availableSeats: 10,
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 3 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.booking.id as string;

    const otherUserRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${otherUserToken}`);
    expect(otherUserRes.status).toBe(403);

    const adminBypassRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminBypassRes.status).toBe(403);

    const dbBooking = await prisma.booking.findUnique({ where: { id: bookingId } });
    expect(dbBooking?.status).toBe(BookingStatus.CONFIRMED);
    expect(dbBooking?.cancelledAt).toBeNull();

    const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(dbEvent?.availableSeats).toBe(7);

    // Admin can still cancel a booking that the admin owns personally
    const adminOwnBookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tickets: 2 });
    expect(adminOwnBookRes.status).toBe(201);

    const adminOwnCancelRes = await request(app)
      .post(`/api/bookings/${adminOwnBookRes.body.booking.id as string}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminOwnCancelRes.status).toBe(200);
    expect(adminOwnCancelRes.body.booking.status).toBe(BookingStatus.CANCELLED);
  });

  it('rejects cancelling an already cancelled booking with 409 without double-restoring seats', async () => {
    const { user: admin } = await createUserAndToken(UserRole.ADMIN, 'admin-double@cancel.test');
    const { token: userToken } = await createUserAndToken(UserRole.USER, 'double@cancel.test');

    const event = await createEventRecord(admin.id, {
      totalSeats: 10,
      availableSeats: 10,
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 4 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.booking.id as string;

    const firstCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(firstCancel.status).toBe(200);

    const secondCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(secondCancel.status).toBe(409);

    const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(dbEvent?.availableSeats).toBe(10);
  });

  it('rejects cancellation after the event has started with 409 and leaves booking and seats untouched', async () => {
    const { user: admin } = await createUserAndToken(UserRole.ADMIN, 'admin-started@cancel.test');
    const { user, token: userToken } = await createUserAndToken(
      UserRole.USER,
      'started@cancel.test',
    );

    const event = await createEventRecord(admin.id, {
      startsAt: new Date(Date.now() - 60 * 1000),
      totalSeats: 12,
      availableSeats: 9,
    });

    const pastBooking = await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        tickets: 3,
        ticketPriceCents: event.ticketPriceCents,
        totalPriceCents: 3 * event.ticketPriceCents,
        status: BookingStatus.CONFIRMED,
        bookedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        cancelledAt: null,
      },
    });

    const cancelRes = await request(app)
      .post(`/api/bookings/${pastBooking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(cancelRes.status).toBe(409);

    const dbBooking = await prisma.booking.findUnique({ where: { id: pastBooking.id } });
    expect(dbBooking?.status).toBe(BookingStatus.CONFIRMED);
    expect(dbBooking?.cancelledAt).toBeNull();

    const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(dbEvent?.availableSeats).toBe(9);
  });

  it('prevents double seat restoration when two simultaneous requests cancel the same booking', async () => {
    const { user: admin } = await createUserAndToken(UserRole.ADMIN, 'admin-race@cancel.test');
    const { token: userToken } = await createUserAndToken(UserRole.USER, 'race@cancel.test');

    const event = await createEventRecord(admin.id, {
      totalSeats: 10,
      availableSeats: 10,
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 5 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.booking.id as string;

    const responses = await Promise.all([
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`),
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`),
    ]);

    const statuses = responses.map((res) => res.status).sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const dbBooking = await prisma.booking.findUnique({ where: { id: bookingId } });
    expect(dbBooking?.status).toBe(BookingStatus.CANCELLED);
    expect(dbBooking?.cancelledAt).not.toBeNull();

    const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(dbEvent?.totalSeats).toBe(10);
    expect(dbEvent?.availableSeats).toBe(10);
  });

  it('preserves exact seat inventory invariants across concurrent cancel, book, and add-seats operations', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      UserRole.ADMIN,
      'admin-mix@cancel.test',
    );
    const { token: ownerToken } = await createUserAndToken(UserRole.USER, 'mix-owner@cancel.test');
    const { token: buyerOneToken } = await createUserAndToken(
      UserRole.USER,
      'mix-buyer1@cancel.test',
    );
    const { token: buyerTwoToken } = await createUserAndToken(
      UserRole.USER,
      'mix-buyer2@cancel.test',
    );
    const { token: buyerThreeToken } = await createUserAndToken(
      UserRole.USER,
      'mix-buyer3@cancel.test',
    );

    const event = await createEventRecord(admin.id, {
      totalSeats: 10,
      availableSeats: 10,
    });

    const initialBooking = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 4 });
    expect(initialBooking.status).toBe(201);

    const bookingId = initialBooking.body.booking.id as string;

    const results = await Promise.all([
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${ownerToken}`),
      request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 5 }),
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${buyerOneToken}`)
        .send({ tickets: 4 }),
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${buyerTwoToken}`)
        .send({ tickets: 5 }),
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${buyerThreeToken}`)
        .send({ tickets: 6 }),
    ]);

    expect(results[0].status).toBe(200);
    expect(results[1].status).toBe(200);
    for (const buyerRes of results.slice(2)) {
      expect([201, 409]).toContain(buyerRes.status);
    }

    const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(dbEvent?.totalSeats).toBe(15);
    expect(dbEvent?.availableSeats).toBeGreaterThanOrEqual(0);
    expect(dbEvent?.availableSeats).toBeLessThanOrEqual(15);

    const confirmedAgg = await prisma.booking.aggregate({
      where: { eventId: event.id, status: BookingStatus.CONFIRMED },
      _sum: { tickets: true },
    });
    const confirmedTickets = confirmedAgg._sum.tickets ?? 0;

    expect(dbEvent?.availableSeats).toBe(15 - confirmedTickets);
  });
});
