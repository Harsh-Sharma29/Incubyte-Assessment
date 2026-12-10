import { BookingStatus, UserRole } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { disconnectPrisma, prisma } from '../../src/database/prisma';
import { signAccessToken } from '../../src/utils/jwt';
import { hashPassword } from '../../src/utils/password';
import { assertTestDatabaseUrl, resetTestDatabase } from '../helpers/db';

describe('POST /api/events/:id/book (PostgreSQL integration)', () => {
  const app = createApp();
  const missingEventId = '550e8400-e29b-41d4-a716-446655440099';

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

  async function createEventFixture(
    createdById: string,
    overrides: Partial<{
      eventCode: string;
      startsAt: Date;
      ticketPriceCents: number;
      totalSeats: number;
      availableSeats: number;
      deletedAt: Date | null;
    }> = {},
  ) {
    const totalSeats = overrides.totalSeats ?? 50;
    return prisma.event.create({
      data: {
        eventCode: overrides.eventCode ?? 'BOOK-EVT-1',
        name: 'Booking Test Concert',
        venue: 'City Arena',
        category: 'Music',
        startsAt: overrides.startsAt ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        ticketPriceCents: overrides.ticketPriceCents ?? 150000,
        totalSeats,
        availableSeats: overrides.availableSeats ?? totalSeats,
        createdById,
        deletedAt: overrides.deletedAt ?? null,
      },
    });
  }

  it('books one and multiple tickets atomically, records price snapshot, and deducts availableSeats', async () => {
    const { user: admin, token: adminToken } = await createUserFixture(
      UserRole.ADMIN,
      'admin@book.test',
    );
    const { user: buyer, token: buyerToken } = await createUserFixture(
      UserRole.USER,
      'buyer@book.test',
    );
    const event = await createEventFixture(admin.id, {
      eventCode: 'CONCERT-2027',
      ticketPriceCents: 150000,
      totalSeats: 20,
      availableSeats: 20,
    });

    const oneRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ tickets: 1 });

    expect(oneRes.status).toBe(201);
    expect(oneRes.body).toEqual({
      message: 'Tickets booked successfully',
      booking: {
        id: expect.any(String),
        eventId: event.id,
        tickets: 1,
        ticketPriceCents: 150000,
        totalPriceCents: 150000,
        status: BookingStatus.CONFIRMED,
        bookedAt: expect.any(String),
      },
    });

    const multiRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ tickets: 2 });

    expect(multiRes.status).toBe(201);
    expect(multiRes.body.booking.tickets).toBe(2);
    expect(multiRes.body.booking.ticketPriceCents).toBe(150000);
    expect(multiRes.body.booking.totalPriceCents).toBe(300000);

    const dbEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(dbEvent.availableSeats).toBe(17);
    expect(dbEvent.totalSeats).toBe(20);

    const dbBooking = await prisma.booking.findUniqueOrThrow({
      where: { id: multiRes.body.booking.id },
    });
    expect(dbBooking.userId).toBe(buyer.id);
    expect(dbBooking.status).toBe(BookingStatus.CONFIRMED);
    expect(dbBooking.cancelledAt).toBeNull();

    // Update event ticket price and verify booking snapshot remains unchanged
    const priceUpdateRes = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CONCERT-2027',
        name: 'Booking Test Concert',
        venue: 'City Arena',
        category: 'Music',
        startsAt: event.startsAt.toISOString(),
        ticketPriceCents: 225000,
      });
    expect(priceUpdateRes.status).toBe(200);

    const snapshotCheck = await prisma.booking.findUniqueOrThrow({
      where: { id: multiRes.body.booking.id },
    });
    expect(snapshotCheck.ticketPriceCents).toBe(150000);
    expect(snapshotCheck.totalPriceCents).toBe(300000);
  });

  it('requires authentication and rejects invalid event UUIDs and client spoofing attempts', async () => {
    const { user: admin } = await createUserFixture(UserRole.ADMIN, 'admin@book.test');
    const { user: buyer, token: buyerToken } = await createUserFixture(
      UserRole.USER,
      'buyer@book.test',
    );
    const { user: otherUser } = await createUserFixture(UserRole.USER, 'other@book.test');
    const event = await createEventFixture(admin.id, { totalSeats: 10 });

    const unauthRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .send({ tickets: 1 });
    expect(unauthRes.status).toBe(401);

    const badIdRes = await request(app)
      .post('/api/events/not-a-uuid/book')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ tickets: 1 });
    expect(badIdRes.status).toBe(400);
    expect(badIdRes.body.error.code).toBe('VALIDATION_ERROR');

    const spoofUserRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ tickets: 1, userId: otherUser.id });
    expect(spoofUserRes.status).toBe(400);

    const spoofPriceRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ tickets: 1, ticketPriceCents: 1 });
    expect(spoofPriceRes.status).toBe(400);

    expect(await prisma.booking.count()).toBe(0);
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).availableSeats).toBe(
      10,
    );
    expect(buyer.id).toBeTruthy();
  });

  it('returns 404 for nonexistent and soft-deleted events without creating bookings', async () => {
    const { user: admin } = await createUserFixture(UserRole.ADMIN, 'admin@book.test');
    const { token: buyerToken } = await createUserFixture(UserRole.USER, 'buyer@book.test');
    const deletedEvent = await createEventFixture(admin.id, {
      eventCode: 'DEL-BOOK',
      deletedAt: new Date(),
    });

    const missingRes = await request(app)
      .post(`/api/events/${missingEventId}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ tickets: 1 });
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error.message).toBe('Event not found');

    const deletedRes = await request(app)
      .post(`/api/events/${deletedEvent.id}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ tickets: 1 });
    expect(deletedRes.status).toBe(404);
    expect(deletedRes.body.error.message).toBe('Event not found');

    expect(await prisma.booking.count()).toBe(0);
  });

  it('rejects past and already-started events with 409 without deducting seats', async () => {
    const { user: admin } = await createUserFixture(UserRole.ADMIN, 'admin@book.test');
    const { token: buyerToken } = await createUserFixture(UserRole.USER, 'buyer@book.test');

    const pastEvent = await createEventFixture(admin.id, {
      eventCode: 'PAST-BOOK',
      startsAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      totalSeats: 10,
    });
    const justStartedEvent = await createEventFixture(admin.id, {
      eventCode: 'STARTED-BOOK',
      startsAt: new Date(Date.now() - 1000),
      totalSeats: 10,
    });

    for (const evt of [pastEvent, justStartedEvent]) {
      const res = await request(app)
        .post(`/api/events/${evt.id}/book`)
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EVENT_ALREADY_STARTED');
      expect((await prisma.event.findUniqueOrThrow({ where: { id: evt.id } })).availableSeats).toBe(
        10,
      );
    }

    expect(await prisma.booking.count()).toBe(0);
  });

  it('rejects sold-out, insufficient-seat, invalid-ticket, and integer-overflow requests without deducting seats', async () => {
    const { user: admin } = await createUserFixture(UserRole.ADMIN, 'admin@book.test');
    const { token: buyerToken } = await createUserFixture(UserRole.USER, 'buyer@book.test');

    const soldOutEvent = await createEventFixture(admin.id, {
      eventCode: 'SOLDOUT-1',
      totalSeats: 10,
      availableSeats: 0,
    });
    const lowSeatEvent = await createEventFixture(admin.id, {
      eventCode: 'LOWSEAT-1',
      totalSeats: 10,
      availableSeats: 3,
    });
    const highPriceEvent = await createEventFixture(admin.id, {
      eventCode: 'HIGHPRICE-1',
      ticketPriceCents: 1_000_000_000,
      totalSeats: 10,
      availableSeats: 10,
    });

    const soldOutRes = await request(app)
      .post(`/api/events/${soldOutEvent.id}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ tickets: 1 });
    expect(soldOutRes.status).toBe(409);
    expect(soldOutRes.body.error).toEqual({
      code: 'INSUFFICIENT_SEATS',
      message: 'Not enough seats available',
      details: [],
    });

    const insufficientRes = await request(app)
      .post(`/api/events/${lowSeatEvent.id}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ tickets: 4 });
    expect(insufficientRes.status).toBe(409);
    expect(insufficientRes.body.error).toEqual({
      code: 'INSUFFICIENT_SEATS',
      message: 'Not enough seats available',
      details: [],
    });
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: lowSeatEvent.id } })).availableSeats,
    ).toBe(3);

    for (const invalidPayload of [{ tickets: 0 }, { tickets: -2 }, { tickets: 1.5 }, { tickets: '2' }, {}]) {
      const badRes = await request(app)
        .post(`/api/events/${lowSeatEvent.id}/book`)
        .set('Authorization', `Bearer ${buyerToken}`)
        .send(invalidPayload);
      expect(badRes.status).toBe(400);
      expect(badRes.body.error.code).toBe('VALIDATION_ERROR');
    }

    const overflowRes = await request(app)
      .post(`/api/events/${highPriceEvent.id}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ tickets: 3 });
    expect(overflowRes.status).toBe(400);
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: highPriceEvent.id } })).availableSeats,
    ).toBe(10);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('prevents concurrent overselling when 5 simultaneous requests book 2 tickets each with 4 seats available', async () => {
    const { user: admin } = await createUserFixture(UserRole.ADMIN, 'admin@book.test');
    const buyers = await Promise.all(
      [1, 2, 3, 4, 5].map((i) => createUserFixture(UserRole.USER, `concurrent-${i}@book.test`)),
    );
    const event = await createEventFixture(admin.id, {
      eventCode: 'RACE-4-SEATS',
      totalSeats: 4,
      availableSeats: 4,
    });

    const responses = await Promise.all(
      buyers.map(({ token }) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 2 }),
      ),
    );

    const created = responses.filter((r) => r.status === 201);
    const conflicted = responses.filter((r) => r.status === 409);

    expect(created).toHaveLength(2);
    expect(conflicted).toHaveLength(3);
    for (const r of conflicted) {
      expect(r.body.error.code).toBe('INSUFFICIENT_SEATS');
    }

    const dbEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(dbEvent.availableSeats).toBe(0);
    expect(dbEvent.availableSeats).toBeGreaterThanOrEqual(0);

    const confirmedBookings = await prisma.booking.findMany({
      where: { eventId: event.id, status: BookingStatus.CONFIRMED },
    });
    expect(confirmedBookings).toHaveLength(2);
    const totalBookedTickets = confirmedBookings.reduce((sum, b) => sum + b.tickets, 0);
    expect(totalBookedTickets).toBe(4);
  });

  it('maintains seat inventory invariants across simultaneous mixed-quantity booking requests', async () => {
    const { user: admin } = await createUserFixture(UserRole.ADMIN, 'admin@book.test');
    const quantities = [3, 4, 2, 5, 1];
    const buyers = await Promise.all(
      quantities.map((_, i) => createUserFixture(UserRole.USER, `mixed-${i}@book.test`)),
    );
    const event = await createEventFixture(admin.id, {
      eventCode: 'RACE-MIXED-7',
      totalSeats: 7,
      availableSeats: 7,
    });

    const responses = await Promise.all(
      quantities.map((tickets, idx) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${buyers[idx].token}`)
          .send({ tickets }),
      ),
    );

    for (const res of responses) {
      expect([201, 409]).toContain(res.status);
    }

    const dbEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(dbEvent.availableSeats).toBeGreaterThanOrEqual(0);
    expect(dbEvent.availableSeats).toBeLessThanOrEqual(dbEvent.totalSeats);

    const confirmedBookings = await prisma.booking.findMany({
      where: { eventId: event.id, status: BookingStatus.CONFIRMED },
    });
    const totalConfirmedTickets = confirmedBookings.reduce((sum, b) => sum + b.tickets, 0);
    expect(totalConfirmedTickets + dbEvent.availableSeats).toBe(7);
  });
});
