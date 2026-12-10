import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { bookingIdParamSchema, bookTicketsSchema } from '../../src/validators/booking.validator';

describe('Booking validators (Cycle 1)', () => {
  describe('bookTicketsSchema', () => {
    it('accepts 1 ticket and multiple positive integer tickets', () => {
      expect(bookTicketsSchema.parse({ tickets: 1 })).toEqual({ tickets: 1 });
      expect(bookTicketsSchema.parse({ tickets: 5 })).toEqual({ tickets: 5 });
      expect(bookTicketsSchema.parse({ tickets: 250 })).toEqual({ tickets: 250 });
    });

    it('rejects zero, negative, and fractional ticket counts', () => {
      for (const badTickets of [0, -1, -10, 1.5, 2.25]) {
        expect(() => bookTicketsSchema.parse({ tickets: badTickets })).toThrow(ZodError);
      }
    });

    it('rejects missing tickets, string values, and integer overflow counts', () => {
      expect(() => bookTicketsSchema.parse({})).toThrow(ZodError);
      expect(() => bookTicketsSchema.parse({ tickets: '2' })).toThrow(ZodError);
      expect(() => bookTicketsSchema.parse({ tickets: 2147483648 })).toThrow(ZodError);
    });

    it('rejects unexpected fields such as userId or ticketPriceCents', () => {
      expect(() =>
        bookTicketsSchema.parse({
          tickets: 2,
          userId: '550e8400-e29b-41d4-a716-446655440000',
        }),
      ).toThrow(ZodError);

      expect(() =>
        bookTicketsSchema.parse({
          tickets: 2,
          ticketPriceCents: 100,
        }),
      ).toThrow(ZodError);
    });
  });

  describe('bookingIdParamSchema', () => {
    it('accepts valid booking UUIDs and rejects malformed IDs', () => {
      expect(
        bookingIdParamSchema.parse({ id: '550e8400-e29b-41d4-a716-446655440000' }),
      ).toEqual({ id: '550e8400-e29b-41d4-a716-446655440000' });

      expect(() => bookingIdParamSchema.parse({ id: 'invalid-uuid' })).toThrow(ZodError);
    });
  });
});
