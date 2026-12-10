import { z } from 'zod';

function trimmedTextSchema(fieldName: string, maxLength: number) {
  return z
    .string({ required_error: `${fieldName} is required` })
    .trim()
    .min(1, `${fieldName} is required`)
    .max(maxLength, `${fieldName} must be at most ${maxLength} characters`);
}

const eventCodeSchema = trimmedTextSchema('eventCode', 64).transform((value) =>
  value.toUpperCase(),
);

const startsAtSchema = z
  .string({ required_error: 'startsAt is required' })
  .datetime({ offset: true, message: 'startsAt must be a valid ISO-8601 date/time' })
  .transform((value) => new Date(value));

const ticketPriceCentsSchema = z
  .number({
    required_error: 'ticketPriceCents is required',
    invalid_type_error: 'ticketPriceCents must be an integer',
  })
  .int('ticketPriceCents must be an integer')
  .min(0, 'ticketPriceCents must be >= 0');

const totalSeatsSchema = z
  .number({
    required_error: 'totalSeats is required',
    invalid_type_error: 'totalSeats must be an integer',
  })
  .int('totalSeats must be an integer')
  .min(1, 'totalSeats must be >= 1');

const editableEventFields = {
  eventCode: eventCodeSchema,
  name: trimmedTextSchema('name', 160),
  venue: trimmedTextSchema('venue', 160),
  category: trimmedTextSchema('category', 80),
  startsAt: startsAtSchema,
  ticketPriceCents: ticketPriceCentsSchema,
};

export const createEventSchema = z
  .object({
    ...editableEventFields,
    totalSeats: totalSeatsSchema,
  })
  .strict();

export const updateEventSchema = z.object(editableEventFields).strict();

export const eventIdParamSchema = z
  .object({
    id: z.string().uuid('Invalid event ID'),
  })
  .strict();

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
