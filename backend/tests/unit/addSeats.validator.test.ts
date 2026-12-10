import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { addSeatsSchema } from '../../src/validators/event.validator';

describe('addSeatsSchema', () => {
  it('accepts positive integer seat counts', () => {
    expect(addSeatsSchema.parse({ seats: 1 })).toEqual({ seats: 1 });
    expect(addSeatsSchema.parse({ seats: 50 })).toEqual({ seats: 50 });
    expect(addSeatsSchema.parse({ seats: 10000 })).toEqual({ seats: 10000 });
  });

  it('rejects zero, negative, and fractional seat counts', () => {
    for (const badSeats of [0, -1, -50, 1.5, 25.25]) {
      expect(() => addSeatsSchema.parse({ seats: badSeats })).toThrow(ZodError);
    }
  });

  it('rejects missing seats, non-numeric seats, and extra properties', () => {
    expect(() => addSeatsSchema.parse({})).toThrow(ZodError);
    expect(() => addSeatsSchema.parse({ seats: '50' })).toThrow(ZodError);
    expect(() =>
      addSeatsSchema.parse({ seats: 50, availableSeats: 500 }),
    ).toThrow(ZodError);
  });
});
