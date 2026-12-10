import { describe, expect, it } from 'vitest';
import { bookingIdParamSchema } from '../../src/validators/booking.validator';

describe('bookingIdParamSchema (booking cancellation params validation)', () => {
  it('accepts valid lowercase and uppercase UUIDs for booking id', () => {
    const lowerResult = bookingIdParamSchema.safeParse({
      id: '550e8400-e29b-41d4-a716-446655440000',
    });
    const upperResult = bookingIdParamSchema.safeParse({
      id: '550E8400-E29B-41D4-A716-446655440000',
    });

    expect(lowerResult.success).toBe(true);
    expect(upperResult.success).toBe(true);
  });

  it('rejects missing or non-UUID booking id values', () => {
    const cases = [
      {},
      { id: '' },
      { id: 'not-a-uuid' },
      { id: '12345' },
      { id: '550e8400-e29b-41d4-a716-44665544000' },
      { id: ' 550e8400-e29b-41d4-a716-446655440000 ' },
      { id: "550e8400-e29b-41d4-a716-446655440000' OR '1'='1" },
    ];

    for (const payload of cases) {
      const result = bookingIdParamSchema.safeParse(payload);
      expect(result.success).toBe(false);
    }
  });

  it('rejects unexpected parameter fields under strict validation', () => {
    const result = bookingIdParamSchema.safeParse({
      id: '550e8400-e29b-41d4-a716-446655440000',
      userId: '550e8400-e29b-41d4-a716-446655440001',
    });

    expect(result.success).toBe(false);
  });
});
