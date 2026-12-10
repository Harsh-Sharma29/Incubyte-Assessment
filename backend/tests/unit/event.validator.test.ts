import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import {
  createEventSchema,
  eventIdParamSchema,
  updateEventSchema,
} from '../../src/validators/event.validator';

describe('Event validators', () => {
  const validFutureIso = '2027-06-15T18:30:00.000Z';

  describe('createEventSchema', () => {
    it('accepts valid creation input and normalizes eventCode to trimmed uppercase', () => {
      const parsed = createEventSchema.parse({
        eventCode: '  conf-2027-a  ',
        name: '  Tech Summit 2027  ',
        venue: '  Main Auditorium  ',
        category: '  Conference  ',
        startsAt: validFutureIso,
        ticketPriceCents: 2500,
        totalSeats: 150,
      });

      expect(parsed.eventCode).toBe('CONF-2027-A');
      expect(parsed.name).toBe('Tech Summit 2027');
      expect(parsed.venue).toBe('Main Auditorium');
      expect(parsed.category).toBe('Conference');
      expect(parsed.startsAt).toEqual(new Date(validFutureIso));
      expect(parsed.ticketPriceCents).toBe(2500);
      expect(parsed.totalSeats).toBe(150);
    });

    it('accepts zero ticketPriceCents for free events', () => {
      const parsed = createEventSchema.parse({
        eventCode: 'FREE-001',
        name: 'Community Meetup',
        venue: 'Hall B',
        category: 'Meetup',
        startsAt: '2027-07-01T10:00:00+05:30',
        ticketPriceCents: 0,
        totalSeats: 50,
      });

      expect(parsed.ticketPriceCents).toBe(0);
    });

    it('rejects missing or blank required string fields', () => {
      const base = {
        eventCode: 'EVT-101',
        name: 'Concert',
        venue: 'Arena',
        category: 'Music',
        startsAt: validFutureIso,
        ticketPriceCents: 1000,
        totalSeats: 100,
      };

      for (const field of ['eventCode', 'name', 'venue', 'category'] as const) {
        expect(() => createEventSchema.parse({ ...base, [field]: '   ' })).toThrow(ZodError);
        const omitted = { ...base };
        delete (omitted as Record<string, unknown>)[field];
        expect(() => createEventSchema.parse(omitted)).toThrow(ZodError);
      }
    });

    it('rejects invalid event dates', () => {
      for (const badDate of ['not-a-date', '2027-02-30T10:00:00Z', '2027-06-15', '']) {
        expect(() =>
          createEventSchema.parse({
            eventCode: 'EVT-102',
            name: 'Concert',
            venue: 'Arena',
            category: 'Music',
            startsAt: badDate,
            ticketPriceCents: 1000,
            totalSeats: 100,
          }),
        ).toThrow(ZodError);
      }
    });

    it('rejects negative and fractional ticket prices', () => {
      for (const badPrice of [-1, -500, 19.99, 10.5]) {
        expect(() =>
          createEventSchema.parse({
            eventCode: 'EVT-103',
            name: 'Concert',
            venue: 'Arena',
            category: 'Music',
            startsAt: validFutureIso,
            ticketPriceCents: badPrice,
            totalSeats: 100,
          }),
        ).toThrow(ZodError);
      }
    });

    it('rejects zero, negative, and fractional seat counts', () => {
      for (const badSeats of [0, -1, -20, 10.5]) {
        expect(() =>
          createEventSchema.parse({
            eventCode: 'EVT-104',
            name: 'Concert',
            venue: 'Arena',
            category: 'Music',
            startsAt: validFutureIso,
            ticketPriceCents: 1000,
            totalSeats: badSeats,
          }),
        ).toThrow(ZodError);
      }
    });

    it('rejects createdById, availableSeats, and unexpected fields', () => {
      expect(() =>
        createEventSchema.parse({
          eventCode: 'EVT-105',
          name: 'Concert',
          venue: 'Arena',
          category: 'Music',
          startsAt: validFutureIso,
          ticketPriceCents: 1000,
          totalSeats: 100,
          createdById: '550e8400-e29b-41d4-a716-446655440000',
        }),
      ).toThrow(ZodError);

      expect(() =>
        createEventSchema.parse({
          eventCode: 'EVT-105',
          name: 'Concert',
          venue: 'Arena',
          category: 'Music',
          startsAt: validFutureIso,
          ticketPriceCents: 1000,
          totalSeats: 100,
          availableSeats: 50,
        }),
      ).toThrow(ZodError);
    });
  });

  describe('updateEventSchema', () => {
    it('accepts valid editable event fields and normalizes eventCode', () => {
      const parsed = updateEventSchema.parse({
        eventCode: '  upd-2027  ',
        name: '  Updated Name  ',
        venue: '  Updated Venue  ',
        category: '  Theater  ',
        startsAt: validFutureIso,
        ticketPriceCents: 4500,
      });

      expect(parsed).toEqual({
        eventCode: 'UPD-2027',
        name: 'Updated Name',
        venue: 'Updated Venue',
        category: 'Theater',
        startsAt: new Date(validFutureIso),
        ticketPriceCents: 4500,
      });
    });

    it('rejects totalSeats, availableSeats, negative price, or invalid date on update', () => {
      expect(() =>
        updateEventSchema.parse({
          eventCode: 'UPD-2027',
          name: 'Updated',
          venue: 'Venue',
          category: 'Theater',
          startsAt: validFutureIso,
          ticketPriceCents: 4500,
          totalSeats: 500,
        }),
      ).toThrow(ZodError);

      expect(() =>
        updateEventSchema.parse({
          eventCode: 'UPD-2027',
          name: 'Updated',
          venue: 'Venue',
          category: 'Theater',
          startsAt: validFutureIso,
          ticketPriceCents: -10,
        }),
      ).toThrow(ZodError);

      expect(() =>
        updateEventSchema.parse({
          eventCode: 'UPD-2027',
          name: 'Updated',
          venue: 'Venue',
          category: 'Theater',
          startsAt: 'invalid-date',
          ticketPriceCents: 4500,
        }),
      ).toThrow(ZodError);
    });
  });

  describe('eventIdParamSchema', () => {
    it('accepts valid UUIDs and rejects malformed IDs', () => {
      expect(
        eventIdParamSchema.parse({ id: '550e8400-e29b-41d4-a716-446655440000' }),
      ).toEqual({ id: '550e8400-e29b-41d4-a716-446655440000' });

      expect(() => eventIdParamSchema.parse({ id: 'not-a-uuid' })).toThrow(ZodError);
    });
  });
});
