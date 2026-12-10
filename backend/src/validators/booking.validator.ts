import { z } from 'zod';

/**
 * Maximum signed 32-bit integer supported by PostgreSQL INTEGER (INT4) columns.
 */
export const MAX_PG_INT32 = 2_147_483_647;

export const bookTicketsSchema = z
  .object({
    tickets: z
      .number({
        required_error: 'tickets is required',
        invalid_type_error: 'tickets must be an integer',
      })
      .int('tickets must be an integer')
      .min(1, 'tickets must be at least 1')
      .max(MAX_PG_INT32, `tickets must not exceed ${MAX_PG_INT32}`),
  })
  .strict();

export const bookingIdParamSchema = z
  .object({
    id: z.string().uuid('Invalid booking ID'),
  })
  .strict();

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
export type BookingIdParamInput = z.infer<typeof bookingIdParamSchema>;
