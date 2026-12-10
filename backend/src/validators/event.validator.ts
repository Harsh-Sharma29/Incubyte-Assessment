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

const isoDateTimeSchema = z
  .string({ required_error: 'startsAt is required' })
  .datetime({ offset: true, message: 'startsAt must be a valid ISO-8601 date/time' });

function parseSearchDate(value: string, boundary: 'start' | 'end'): Date | null {
  const trimmed = value.trim();
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);

  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const candidate = new Date(
      boundary === 'start'
        ? Date.UTC(year, month - 1, day, 0, 0, 0, 0)
        : Date.UTC(year, month - 1, day, 23, 59, 59, 999),
    );

    if (
      candidate.getUTCFullYear() !== year ||
      candidate.getUTCMonth() !== month - 1 ||
      candidate.getUTCDate() !== day
    ) {
      return null;
    }

    return candidate;
  }

  const parsedIso = isoDateTimeSchema.safeParse(trimmed);
  if (!parsedIso.success) {
    return null;
  }

  return new Date(trimmed);
}

function searchDateQuerySchema(fieldName: string, boundary: 'start' | 'end') {
  return z
    .string()
    .transform((value, ctx) => {
      const parsed = parseSearchDate(value, boundary);
      if (!parsed) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${fieldName} must be a valid YYYY-MM-DD or ISO-8601 date/time`,
        });
        return z.NEVER;
      }
      return parsed;
    })
    .optional();
}

function nonNegativeIntQuerySchema(fieldName: string) {
  return z
    .string()
    .trim()
    .regex(/^\d+$/, `${fieldName} must be a non-negative integer`)
    .transform((value) => Number.parseInt(value, 10))
    .optional();
}

function optionalTextFilterSchema() {
  return z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? undefined : value))
    .optional();
}

const startsAtSchema = isoDateTimeSchema.transform((value) => new Date(value));

function integerMinSchema(fieldName: string, minValue: number) {
  return z
    .number({
      required_error: `${fieldName} is required`,
      invalid_type_error: `${fieldName} must be an integer`,
    })
    .int(`${fieldName} must be an integer`)
    .min(minValue, `${fieldName} must be >= ${minValue}`);
}

const ticketPriceCentsSchema = integerMinSchema('ticketPriceCents', 0);
const totalSeatsSchema = integerMinSchema('totalSeats', 1);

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

export const searchEventsQuerySchema = z
  .object({
    name: optionalTextFilterSchema(),
    venue: optionalTextFilterSchema(),
    category: optionalTextFilterSchema(),
    startDate: searchDateQuerySchema('startDate', 'start'),
    endDate: searchDateQuerySchema('endDate', 'end'),
    minPriceCents: nonNegativeIntQuerySchema('minPriceCents'),
    maxPriceCents: nonNegativeIntQuerySchema('maxPriceCents'),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.startDate > data.endDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startDate'],
        message: 'startDate must not be later than endDate',
      });
    }

    if (
      data.minPriceCents !== undefined &&
      data.maxPriceCents !== undefined &&
      data.minPriceCents > data.maxPriceCents
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPriceCents'],
        message: 'minPriceCents must not exceed maxPriceCents',
      });
    }
  });

export const addSeatsSchema = z
  .object({
    seats: integerMinSchema('seats', 1),
  })
  .strict();

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
