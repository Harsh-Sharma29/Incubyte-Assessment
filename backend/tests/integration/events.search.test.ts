import { UserRole } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { disconnectPrisma, prisma } from '../../src/database/prisma';
import { signAccessToken } from '../../src/utils/jwt';
import { hashPassword } from '../../src/utils/password';
import { assertTestDatabaseUrl, resetTestDatabase } from '../helpers/db';

describe('GET /api/events/search (PostgreSQL integration)', () => {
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

  async function seedSearchDataset() {
    const passwordHash = await hashPassword('SecurePassword123');
    const admin = await prisma.user.create({
      data: {
        name: 'Admin Fixture',
        email: 'admin@search.test',
        passwordHash,
        role: UserRole.ADMIN,
      },
    });
    const attendee = await prisma.user.create({
      data: {
        name: 'Attendee Fixture',
        email: 'user@search.test',
        passwordHash,
        role: UserRole.USER,
      },
    });
    const userToken = signAccessToken({ sub: attendee.id, role: attendee.role });

    const now = Date.now();
    const daysFromNow = (days: number) => new Date(now + days * 24 * 60 * 60 * 1000);

    await prisma.event.createMany({
      data: [
        {
          eventCode: 'SRCH-PAST',
          name: 'Past Rock Show',
          venue: 'Main Arena',
          category: 'Music',
          startsAt: daysFromNow(-3),
          ticketPriceCents: 2000,
          totalSeats: 100,
          availableSeats: 90,
          createdById: admin.id,
        },
        {
          eventCode: 'SRCH-DELETED',
          name: 'Deleted Rock Show',
          venue: 'Main Arena',
          category: 'Music',
          startsAt: daysFromNow(10),
          ticketPriceCents: 2000,
          totalSeats: 100,
          availableSeats: 90,
          createdById: admin.id,
          deletedAt: new Date(),
        },
        {
          eventCode: 'SRCH-FREE',
          name: 'Community Code Night',
          venue: 'Tech Hub Hall',
          category: 'Workshop',
          startsAt: daysFromNow(5),
          ticketPriceCents: 0,
          totalSeats: 50,
          availableSeats: 35,
          createdById: admin.id,
        },
        {
          eventCode: 'SRCH-ROCK-1',
          name: 'Indie Rock Live',
          venue: 'Downtown Arena',
          category: 'Music',
          startsAt: daysFromNow(10),
          ticketPriceCents: 2500,
          totalSeats: 200,
          availableSeats: 120,
          createdById: admin.id,
        },
        {
          eventCode: 'SRCH-CONF-1',
          name: 'Cloud Architecture Summit',
          venue: 'Grand Convention Center',
          category: 'Conference',
          startsAt: daysFromNow(15),
          ticketPriceCents: 5000,
          totalSeats: 300,
          availableSeats: 250,
          createdById: admin.id,
        },
        {
          eventCode: 'SRCH-THEATER-1',
          name: 'Classical Symphony Night',
          venue: 'Downtown Theater',
          category: 'Music Theater',
          startsAt: daysFromNow(25),
          ticketPriceCents: 7500,
          totalSeats: 150,
          availableSeats: 80,
          createdById: admin.id,
        },
      ],
    });

    return { userToken, daysFromNow };
  }

  it('rejects unauthenticated requests with HTTP 401', async () => {
    const res = await request(app).get('/api/events/search');
    expect(res.status).toBe(401);
  });

  it('returns all upcoming non-deleted events ordered by startsAt ascending on empty search', async () => {
    const { userToken } = await seedSearchDataset();

    const res = await request(app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'SRCH-FREE',
      'SRCH-ROCK-1',
      'SRCH-CONF-1',
      'SRCH-THEATER-1',
    ]);
    expect(res.body.events[1].availableSeats).toBe(120);
  });

  it('supports case-insensitive partial matching on name and venue and case-insensitive category matching', async () => {
    const { userToken } = await seedSearchDataset();

    const byName = await request(app)
      .get('/api/events/search')
      .query({ name: 'rOcK' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(byName.status).toBe(200);
    expect(byName.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'SRCH-ROCK-1',
    ]);

    const byVenue = await request(app)
      .get('/api/events/search')
      .query({ venue: 'dOwNtOwN' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(byVenue.status).toBe(200);
    expect(byVenue.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'SRCH-ROCK-1',
      'SRCH-THEATER-1',
    ]);

    const byCategory = await request(app)
      .get('/api/events/search')
      .query({ category: 'mUsIc' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(byCategory.status).toBe(200);
    expect(byCategory.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'SRCH-ROCK-1',
    ]);
  });

  it('filters by inclusive startDate, endDate, and combined date ranges while still excluding past events', async () => {
    const { userToken } = await seedSearchDataset();
    const events = await prisma.event.findMany({
      where: { deletedAt: null, startsAt: { gt: new Date() } },
      orderBy: { startsAt: 'asc' },
    });

    const rockStart = events.find((e) => e.eventCode === 'SRCH-ROCK-1')!.startsAt.toISOString();
    const confStart = events.find((e) => e.eventCode === 'SRCH-CONF-1')!.startsAt.toISOString();

    const byStartOnly = await request(app)
      .get('/api/events/search')
      .query({ startDate: rockStart })
      .set('Authorization', `Bearer ${userToken}`);
    expect(byStartOnly.status).toBe(200);
    expect(byStartOnly.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'SRCH-ROCK-1',
      'SRCH-CONF-1',
      'SRCH-THEATER-1',
    ]);

    const byEndOnly = await request(app)
      .get('/api/events/search')
      .query({ endDate: confStart })
      .set('Authorization', `Bearer ${userToken}`);
    expect(byEndOnly.status).toBe(200);
    expect(byEndOnly.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'SRCH-FREE',
      'SRCH-ROCK-1',
      'SRCH-CONF-1',
    ]);

    const byBothDates = await request(app)
      .get('/api/events/search')
      .query({ startDate: rockStart, endDate: confStart })
      .set('Authorization', `Bearer ${userToken}`);
    expect(byBothDates.status).toBe(200);
    expect(byBothDates.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'SRCH-ROCK-1',
      'SRCH-CONF-1',
    ]);

    const withPastStart = await request(app)
      .get('/api/events/search')
      .query({ startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString() })
      .set('Authorization', `Bearer ${userToken}`);
    expect(withPastStart.status).toBe(200);
    expect(
      withPastStart.body.events.some((e: { eventCode: string }) => e.eventCode === 'SRCH-PAST'),
    ).toBe(false);
  });

  it('filters by inclusive minPriceCents, maxPriceCents, and combined filters', async () => {
    const { userToken } = await seedSearchDataset();
    const events = await prisma.event.findMany({
      where: { deletedAt: null, startsAt: { gt: new Date() } },
      orderBy: { startsAt: 'asc' },
    });
    const confStart = events.find((e) => e.eventCode === 'SRCH-CONF-1')!.startsAt.toISOString();

    const byMinPrice = await request(app)
      .get('/api/events/search')
      .query({ minPriceCents: '5000' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(byMinPrice.status).toBe(200);
    expect(byMinPrice.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'SRCH-CONF-1',
      'SRCH-THEATER-1',
    ]);

    const byMaxPrice = await request(app)
      .get('/api/events/search')
      .query({ maxPriceCents: '2500' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(byMaxPrice.status).toBe(200);
    expect(byMaxPrice.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'SRCH-FREE',
      'SRCH-ROCK-1',
    ]);

    const combined = await request(app)
      .get('/api/events/search')
      .query({
        name: 'Summit',
        venue: 'Convention',
        category: 'conference',
        startDate: confStart,
        endDate: confStart,
        minPriceCents: '5000',
        maxPriceCents: '5000',
      })
      .set('Authorization', `Bearer ${userToken}`);
    expect(combined.status).toBe(200);
    expect(combined.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'SRCH-CONF-1',
    ]);
  });

  it('rejects invalid dates, invalid prices, reversed date ranges, and reversed price ranges with HTTP 400', async () => {
    const { userToken } = await seedSearchDataset();

    const badQueries = [
      { startDate: 'not-a-date' },
      { endDate: '2027-02-30' },
      { minPriceCents: '-1' },
      { maxPriceCents: '19.99' },
      { startDate: '2027-07-10T00:00:00Z', endDate: '2027-07-01T00:00:00Z' },
      { minPriceCents: '5000', maxPriceCents: '1000' },
    ];

    for (const query of badQueries) {
      const res = await request(app)
        .get('/api/events/search')
        .query(query)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('handles special SQL-like characters safely via parameterized ORM filters', async () => {
    const { userToken } = await seedSearchDataset();

    const res = await request(app)
      .get('/api/events/search')
      .query({ name: "'; DROP TABLE events; --" })
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events).toEqual([]);
    expect(await prisma.event.count()).toBe(6);
  });
});
