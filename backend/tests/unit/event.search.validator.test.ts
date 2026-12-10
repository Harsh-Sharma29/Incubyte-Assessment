import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { searchEventsQuerySchema } from '../../src/validators/event.validator';

describe('searchEventsQuerySchema', () => {
  it('accepts an empty query object', () => {
    expect(searchEventsQuerySchema.parse({})).toEqual({});
  });

  it('trims text filters and parses non-negative integer price bounds', () => {
    const parsed = searchEventsQuerySchema.parse({
      name: '  rock  ',
      venue: '  stadium  ',
      category: '  Concert  ',
      minPriceCents: '0',
      maxPriceCents: '5000',
    });

    expect(parsed).toEqual({
      name: 'rock',
      venue: 'stadium',
      category: 'Concert',
      minPriceCents: 0,
      maxPriceCents: 5000,
    });
  });

  it('parses YYYY-MM-DD date boundaries inclusively and full ISO datetimes', () => {
    const dayRange = searchEventsQuerySchema.parse({
      startDate: '2027-06-15',
      endDate: '2027-06-15',
    });

    expect(dayRange.startDate).toEqual(new Date('2027-06-15T00:00:00.000Z'));
    expect(dayRange.endDate).toEqual(new Date('2027-06-15T23:59:59.999Z'));

    const isoRange = searchEventsQuerySchema.parse({
      startDate: '2027-06-15T10:00:00.000Z',
      endDate: '2027-06-15T20:00:00+05:30',
    });

    expect(isoRange.startDate).toEqual(new Date('2027-06-15T10:00:00.000Z'));
    expect(isoRange.endDate).toEqual(new Date('2027-06-15T20:00:00+05:30'));
  });

  it('rejects invalid date formats with ZodError', () => {
    for (const badDate of ['not-a-date', '2027-02-30', '2027-13-01', '']) {
      expect(() => searchEventsQuerySchema.parse({ startDate: badDate })).toThrow(ZodError);
      expect(() => searchEventsQuerySchema.parse({ endDate: badDate })).toThrow(ZodError);
    }
  });

  it('rejects invalid price query values with ZodError', () => {
    for (const badPrice of ['-1', '-500', '10.5', 'abc', '']) {
      expect(() => searchEventsQuerySchema.parse({ minPriceCents: badPrice })).toThrow(ZodError);
      expect(() => searchEventsQuerySchema.parse({ maxPriceCents: badPrice })).toThrow(ZodError);
    }
  });

  it('rejects reversed date and price ranges with ZodError', () => {
    expect(() =>
      searchEventsQuerySchema.parse({
        startDate: '2027-06-20T00:00:00.000Z',
        endDate: '2027-06-15T00:00:00.000Z',
      }),
    ).toThrow(ZodError);

    expect(() =>
      searchEventsQuerySchema.parse({
        minPriceCents: '5000',
        maxPriceCents: '2000',
      }),
    ).toThrow(ZodError);
  });

  it('rejects unexpected query parameters', () => {
    expect(() =>
      searchEventsQuerySchema.parse({
        name: 'Rock',
        unknownParam: 'hack',
      }),
    ).toThrow(ZodError);
  });
});
