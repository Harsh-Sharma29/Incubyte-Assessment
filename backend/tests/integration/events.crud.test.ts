import { BookingStatus, UserRole } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { disconnectPrisma, prisma } from '../../src/database/prisma';
import { signAccessToken } from '../../src/utils/jwt';
import { hashPassword } from '../../src/utils/password';
import { assertTestDatabaseUrl, resetTestDatabase } from '../helpers/db';

describe('Event CRUD API (/api/events — PostgreSQL integration)', () => {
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

  function futureIso(daysAhead: number): string {
    return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
  }

  function pastIso(daysAgo: number): string {
    return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
  }

  describe('POST /api/events (Creation)', () => {
    it('allows ADMIN to create an event, sets availableSeats = totalSeats, and assigns createdById from auth context', async () => {
      const { user: admin, token: adminToken } = await createUserAndToken(
        UserRole.ADMIN,
        'admin@events.test',
      );
      const startsAt = futureIso(10);

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: '  rock-fest-2027  ',
          name: 'Rock Fest 2027',
          venue: 'Grand Stadium',
          category: 'Concert',
          startsAt,
          ticketPriceCents: 4999,
          totalSeats: 250,
        });

      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        message: 'Event created successfully',
        event: {
          id: expect.any(String),
          eventCode: 'ROCK-FEST-2027',
          name: 'Rock Fest 2027',
          venue: 'Grand Stadium',
          category: 'Concert',
          startsAt,
          ticketPriceCents: 4999,
          totalSeats: 250,
          availableSeats: 250,
          createdById: admin.id,
          createdAt: expect.any(String),
          updatedAt: expect.any(String),
        },
      });
    });

    it('rejects event creation by USER with 403 and unauthenticated requests with 401', async () => {
      const { token: userToken } = await createUserAndToken(UserRole.USER, 'user@events.test');
      const payload = {
        eventCode: 'EVT-AUTH-1',
        name: 'Tech Talk',
        venue: 'Hall A',
        category: 'Conference',
        startsAt: futureIso(5),
        ticketPriceCents: 1500,
        totalSeats: 80,
      };

      const unauthRes = await request(app).post('/api/events').send(payload);
      expect(unauthRes.status).toBe(401);

      const userRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(payload);
      expect(userRes.status).toBe(403);
      expect(await prisma.event.count()).toBe(0);
    });

    it('rejects duplicate eventCode including casing/whitespace differences and concurrent duplicates with 409', async () => {
      const { token: adminToken } = await createUserAndToken(
        UserRole.ADMIN,
        'admin@events.test',
      );
      const basePayload = {
        eventCode: 'EVT-DUP-1',
        name: 'First Event',
        venue: 'Venue 1',
        category: 'Conference',
        startsAt: futureIso(12),
        ticketPriceCents: 2000,
        totalSeats: 100,
      };

      const firstRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(basePayload);
      expect(firstRes.status).toBe(201);

      const dupNormalizedRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...basePayload,
          eventCode: '  evt-dup-1  ',
          name: 'Second Event',
        });
      expect(dupNormalizedRes.status).toBe(409);
      expect(dupNormalizedRes.body.error.code).toBe('CONFLICT');

      const racePayload = { ...basePayload, eventCode: 'EVT-RACE-1' };
      const [raceA, raceB] = await Promise.all([
        request(app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(racePayload),
        request(app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(racePayload),
      ]);
      expect([raceA.status, raceB.status].sort((a, b) => a - b)).toEqual([201, 409]);
    });

    it('rejects invalid payloads and createdById spoofing with 400', async () => {
      const { token: adminToken } = await createUserAndToken(
        UserRole.ADMIN,
        'admin@events.test',
      );
      const { user: otherUser } = await createUserAndToken(UserRole.USER, 'other@events.test');

      const invalidRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-BAD',
          name: '',
          venue: 'Arena',
          category: 'Sports',
          startsAt: 'bad-date',
          ticketPriceCents: -50,
          totalSeats: 0,
        });
      expect(invalidRes.status).toBe(400);
      expect(invalidRes.body.error.code).toBe('VALIDATION_ERROR');

      const spoofRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-SPOOF',
          name: 'Spoofed Event',
          venue: 'Arena',
          category: 'Sports',
          startsAt: futureIso(5),
          ticketPriceCents: 1000,
          totalSeats: 50,
          createdById: otherUser.id,
        });
      expect(spoofRes.status).toBe(400);
      expect(spoofRes.body.error.code).toBe('VALIDATION_ERROR');
      expect(await prisma.event.count()).toBe(0);
    });
  });

  describe('GET /api/events (Listing)', () => {
    it('requires authentication and returns only upcoming non-deleted events ordered by startsAt ascending with availableSeats', async () => {
      const { user: admin } = await createUserAndToken(UserRole.ADMIN, 'admin@events.test');
      const { token: userToken } = await createUserAndToken(UserRole.USER, 'user@events.test');

      const unauthRes = await request(app).get('/api/events');
      expect(unauthRes.status).toBe(401);

      await prisma.event.createMany({
        data: [
          {
            eventCode: 'PAST-EVT',
            name: 'Past Event',
            venue: 'Old Hall',
            category: 'Music',
            startsAt: new Date(pastIso(2)),
            ticketPriceCents: 1000,
            totalSeats: 50,
            availableSeats: 50,
            createdById: admin.id,
          },
          {
            eventCode: 'DELETED-EVT',
            name: 'Deleted Upcoming Event',
            venue: 'Hall C',
            category: 'Theater',
            startsAt: new Date(futureIso(3)),
            ticketPriceCents: 2000,
            totalSeats: 60,
            availableSeats: 60,
            createdById: admin.id,
            deletedAt: new Date(),
          },
          {
            eventCode: 'LATER-EVT',
            name: 'Later Event',
            venue: 'Stadium',
            category: 'Sports',
            startsAt: new Date(futureIso(20)),
            ticketPriceCents: 3500,
            totalSeats: 200,
            availableSeats: 175,
            createdById: admin.id,
          },
          {
            eventCode: 'SOONER-EVT',
            name: 'Sooner Event',
            venue: 'Club',
            category: 'Music',
            startsAt: new Date(futureIso(4)),
            ticketPriceCents: 1500,
            totalSeats: 100,
            availableSeats: 42,
            createdById: admin.id,
          },
        ],
      });

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(2);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'SOONER-EVT',
        'LATER-EVT',
      ]);
      expect(res.body.events[0].availableSeats).toBe(42);
      expect(res.body.events[1].availableSeats).toBe(175);
    });
  });

  describe('PUT /api/events/:id (Updating)', () => {
    it('allows ADMIN to update details with same eventCode, preserves seats and historical booking price snapshots', async () => {
      const { user: admin, token: adminToken } = await createUserAndToken(
        UserRole.ADMIN,
        'admin@events.test',
      );
      const { user: attendee } = await createUserAndToken(UserRole.USER, 'buyer@events.test');

      const event = await prisma.event.create({
        data: {
          eventCode: 'ORIG-100',
          name: 'Original Title',
          venue: 'Original Venue',
          category: 'Conference',
          startsAt: new Date(futureIso(10)),
          ticketPriceCents: 3000,
          totalSeats: 100,
          availableSeats: 80,
          createdById: admin.id,
        },
      });

      const booking = await prisma.booking.create({
        data: {
          userId: attendee.id,
          eventId: event.id,
          tickets: 2,
          ticketPriceCents: 3000,
          totalPriceCents: 6000,
          status: BookingStatus.CONFIRMED,
        },
      });

      const newStartsAt = futureIso(15);
      const updateRes = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: '  orig-100  ',
          name: 'Updated Title',
          venue: 'Updated Venue',
          category: 'Workshop',
          startsAt: newStartsAt,
          ticketPriceCents: 5500,
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.event).toMatchObject({
        id: event.id,
        eventCode: 'ORIG-100',
        name: 'Updated Title',
        venue: 'Updated Venue',
        category: 'Workshop',
        startsAt: newStartsAt,
        ticketPriceCents: 5500,
        totalSeats: 100,
        availableSeats: 80,
      });

      const unchangedBooking = await prisma.booking.findUniqueOrThrow({
        where: { id: booking.id },
      });
      expect(unchangedBooking.ticketPriceCents).toBe(3000);
      expect(unchangedBooking.totalPriceCents).toBe(6000);

      const seatTamperRes = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'ORIG-100',
          name: 'Tamper Attempt',
          venue: 'Updated Venue',
          category: 'Workshop',
          startsAt: newStartsAt,
          ticketPriceCents: 5500,
          totalSeats: 500,
        });
      expect(seatTamperRes.status).toBe(400);
      expect(seatTamperRes.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects update from USER (403), unauthenticated (401), duplicate eventCode (409), and missing/deleted events (404)', async () => {
      const { user: admin, token: adminToken } = await createUserAndToken(
        UserRole.ADMIN,
        'admin@events.test',
      );
      const { token: userToken } = await createUserAndToken(UserRole.USER, 'user@events.test');

      const eventA = await prisma.event.create({
        data: {
          eventCode: 'EVT-A',
          name: 'Event A',
          venue: 'Venue A',
          category: 'Music',
          startsAt: new Date(futureIso(8)),
          ticketPriceCents: 1000,
          totalSeats: 50,
          availableSeats: 50,
          createdById: admin.id,
        },
      });

      const eventB = await prisma.event.create({
        data: {
          eventCode: 'EVT-B',
          name: 'Event B',
          venue: 'Venue B',
          category: 'Music',
          startsAt: new Date(futureIso(9)),
          ticketPriceCents: 1200,
          totalSeats: 60,
          availableSeats: 60,
          createdById: admin.id,
        },
      });

      const deletedEvent = await prisma.event.create({
        data: {
          eventCode: 'EVT-DEL',
          name: 'Deleted Event',
          venue: 'Venue D',
          category: 'Music',
          startsAt: new Date(futureIso(9)),
          ticketPriceCents: 1200,
          totalSeats: 60,
          availableSeats: 60,
          createdById: admin.id,
          deletedAt: new Date(),
        },
      });

      const updatePayload = {
        eventCode: 'EVT-NEW',
        name: 'Changed',
        venue: 'Changed Venue',
        category: 'Music',
        startsAt: futureIso(10),
        ticketPriceCents: 2000,
      };

      expect((await request(app).put(`/api/events/${eventA.id}`).send(updatePayload)).status).toBe(
        401,
      );
      expect(
        (
          await request(app)
            .put(`/api/events/${eventA.id}`)
            .set('Authorization', `Bearer ${userToken}`)
            .send(updatePayload)
        ).status,
      ).toBe(403);

      const dupRes = await request(app)
        .put(`/api/events/${eventA.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...updatePayload, eventCode: ' evt-b ' });
      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error.code).toBe('CONFLICT');

      const notFoundRes = await request(app)
        .put(`/api/events/${missingEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updatePayload);
      expect(notFoundRes.status).toBe(404);

      const deletedUpdateRes = await request(app)
        .put(`/api/events/${deletedEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updatePayload);
      expect(deletedUpdateRes.status).toBe(404);
      expect(eventB.id).toBeTruthy();
    });
  });

  describe('DELETE /api/events/:id (Soft Deletion)', () => {
    it('allows ADMIN to soft-delete an event, preserves bookings, excludes from listings, and returns 404 when already deleted', async () => {
      const { user: admin, token: adminToken } = await createUserAndToken(
        UserRole.ADMIN,
        'admin@events.test',
      );
      const { user: attendee, token: userToken } = await createUserAndToken(
        UserRole.USER,
        'user@events.test',
      );

      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-SOFT-DEL',
          name: 'Event To Delete',
          venue: 'Main Hall',
          category: 'Theater',
          startsAt: new Date(futureIso(10)),
          ticketPriceCents: 2500,
          totalSeats: 100,
          availableSeats: 97,
          createdById: admin.id,
        },
      });

      const booking = await prisma.booking.create({
        data: {
          userId: attendee.id,
          eventId: event.id,
          tickets: 3,
          ticketPriceCents: 2500,
          totalPriceCents: 7500,
          status: BookingStatus.CONFIRMED,
        },
      });

      expect((await request(app).delete(`/api/events/${event.id}`)).status).toBe(401);
      expect(
        (
          await request(app)
            .delete(`/api/events/${event.id}`)
            .set('Authorization', `Bearer ${userToken}`)
        ).status,
      ).toBe(403);

      const deleteRes = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body).toEqual({
        message: 'Event deleted successfully',
      });

      const dbEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(dbEvent.deletedAt).not.toBeNull();

      const preservedBooking = await prisma.booking.findUnique({ where: { id: booking.id } });
      expect(preservedBooking).not.toBeNull();
      expect(preservedBooking!.tickets).toBe(3);

      const listRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.events).toHaveLength(0);

      const secondDeleteRes = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(secondDeleteRes.status).toBe(404);

      const missingDeleteRes = await request(app)
        .delete(`/api/events/${missingEventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(missingDeleteRes.status).toBe(404);
    });
  });
});
