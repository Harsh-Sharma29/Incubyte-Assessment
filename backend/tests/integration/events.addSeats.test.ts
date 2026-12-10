import { BookingStatus, UserRole } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { disconnectPrisma, prisma } from '../../src/database/prisma';
import { signAccessToken } from '../../src/utils/jwt';
import { hashPassword } from '../../src/utils/password';
import { assertTestDatabaseUrl, resetTestDatabase } from '../helpers/db';

describe('POST /api/events/:id/add-seats (PostgreSQL integration)', () => {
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

  async function createFixtures() {
    const passwordHash = await hashPassword('SecurePassword123');
    const admin = await prisma.user.create({
      data: {
        name: 'Admin User',
        email: 'admin@seats.test',
        passwordHash,
        role: UserRole.ADMIN,
      },
    });
    const user = await prisma.user.create({
      data: {
        name: 'Regular User',
        email: 'user@seats.test',
        passwordHash,
        role: UserRole.USER,
      },
    });
    const adminToken = signAccessToken({ sub: admin.id, role: admin.role });
    const userToken = signAccessToken({ sub: user.id, role: user.role });

    const event = await prisma.event.create({
      data: {
        eventCode: 'SEATS-100',
        name: 'Capacity Test Event',
        venue: 'Main Arena',
        category: 'Concert',
        startsAt: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
        ticketPriceCents: 3500,
        totalSeats: 100,
        availableSeats: 70,
        createdById: admin.id,
      },
    });

    const booking = await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        tickets: 30,
        ticketPriceCents: 3500,
        totalPriceCents: 105000,
        status: BookingStatus.CONFIRMED,
      },
    });

    return { admin, adminToken, user, userToken, event, booking };
  }

  it('allows ADMIN to add seats, increases totalSeats and availableSeats identically, preserves bookings, and updates listings', async () => {
    const { adminToken, userToken, event, booking } = await createFixtures();

    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      message: 'Seats added successfully',
      event: expect.objectContaining({
        id: event.id,
        eventCode: 'SEATS-100',
        totalSeats: 150,
        availableSeats: 120,
        ticketPriceCents: 3500,
      }),
    });

    const preservedBooking = await prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
    });
    expect(preservedBooking.tickets).toBe(30);
    expect(preservedBooking.ticketPriceCents).toBe(3500);
    expect(preservedBooking.totalPriceCents).toBe(105000);
    expect(preservedBooking.status).toBe(BookingStatus.CONFIRMED);

    const listRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.events[0].totalSeats).toBe(150);
    expect(listRes.body.events[0].availableSeats).toBe(120);
  });

  it('rejects unauthenticated requests with 401 and USER requests with 403', async () => {
    const { userToken, event } = await createFixtures();

    const unauthRes = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .send({ seats: 10 });
    expect(unauthRes.status).toBe(401);

    const userRes = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 10 });
    expect(userRes.status).toBe(403);

    const dbEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(dbEvent.totalSeats).toBe(100);
    expect(dbEvent.availableSeats).toBe(70);
  });

  it('rejects zero, negative, fractional, missing seats, and invalid UUID with 400', async () => {
    const { adminToken, event } = await createFixtures();

    for (const payload of [{ seats: 0 }, { seats: -5 }, { seats: 12.5 }, {}]) {
      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }

    const badIdRes = await request(app)
      .post('/api/events/not-a-uuid/add-seats')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 10 });
    expect(badIdRes.status).toBe(400);
    expect(badIdRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 404 for nonexistent or soft-deleted events', async () => {
    const { adminToken, event } = await createFixtures();

    const missingRes = await request(app)
      .post(`/api/events/${missingEventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 25 });
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error.message).toBe('Event not found');

    await prisma.event.update({
      where: { id: event.id },
      data: { deletedAt: new Date() },
    });

    const deletedRes = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 25 });
    expect(deletedRes.status).toBe(404);
    expect(deletedRes.body.error.message).toBe('Event not found');
  });

  it('prevents lost updates during concurrent add-seats requests', async () => {
    const { adminToken, event } = await createFixtures();

    const additions = [10, 20, 30, 40, 50];
    const responses = await Promise.all(
      additions.map((seats) =>
        request(app)
          .post(`/api/events/${event.id}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ seats }),
      ),
    );

    for (const res of responses) {
      expect(res.status).toBe(200);
    }

    const dbEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(dbEvent.totalSeats).toBe(100 + 150);
    expect(dbEvent.availableSeats).toBe(70 + 150);
  });
});
