import { Prisma } from '@prisma/client';
import { prisma } from '../database/prisma';
import { ConflictError, NotFoundError } from '../utils/errors';
import type { CreateEventInput, UpdateEventInput } from '../validators/event.validator';

export const safeEventSelect = {
  id: true,
  eventCode: true,
  name: true,
  venue: true,
  category: true,
  startsAt: true,
  ticketPriceCents: true,
  totalSeats: true,
  availableSeats: true,
  createdById: true,
  createdAt: true,
  updatedAt: true,
} as const;

export type EventDto = Prisma.EventGetPayload<{ select: typeof safeEventSelect }>;

const DUPLICATE_EVENT_CODE_MESSAGE = 'An event with this event code already exists';
const EVENT_NOT_FOUND_MESSAGE = 'Event not found';

function normalizeEventCode(eventCode: string): string {
  return eventCode.trim().toUpperCase();
}

function handleEventConflictError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw new ConflictError(DUPLICATE_EVENT_CODE_MESSAGE);
  }
  throw error;
}

export async function createEvent(
  input: CreateEventInput,
  adminUserId: string,
): Promise<EventDto> {
  const normalizedCode = normalizeEventCode(input.eventCode);

  const existing = await prisma.event.findUnique({
    where: { eventCode: normalizedCode },
    select: { id: true },
  });

  if (existing) {
    throw new ConflictError(DUPLICATE_EVENT_CODE_MESSAGE);
  }

  try {
    return await prisma.event.create({
      data: {
        eventCode: normalizedCode,
        name: input.name,
        venue: input.venue,
        category: input.category,
        startsAt: input.startsAt,
        ticketPriceCents: input.ticketPriceCents,
        totalSeats: input.totalSeats,
        availableSeats: input.totalSeats,
        createdById: adminUserId,
      },
      select: safeEventSelect,
    });
  } catch (error) {
    handleEventConflictError(error);
  }
}

export async function listUpcomingEvents(): Promise<EventDto[]> {
  return prisma.event.findMany({
    where: {
      deletedAt: null,
      startsAt: { gt: new Date() },
    },
    orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
    select: safeEventSelect,
  });
}

export async function updateEvent(
  eventId: string,
  input: UpdateEventInput,
): Promise<EventDto> {
  const normalizedCode = normalizeEventCode(input.eventCode);

  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.event.findFirst({
        where: { id: eventId, deletedAt: null },
        select: { id: true, eventCode: true },
      });

      if (!existing) {
        throw new NotFoundError(EVENT_NOT_FOUND_MESSAGE);
      }

      if (normalizedCode !== existing.eventCode) {
        const duplicate = await tx.event.findUnique({
          where: { eventCode: normalizedCode },
          select: { id: true },
        });
        if (duplicate) {
          throw new ConflictError(DUPLICATE_EVENT_CODE_MESSAGE);
        }
      }

      return tx.event.update({
        where: { id: eventId },
        data: {
          eventCode: normalizedCode,
          name: input.name,
          venue: input.venue,
          category: input.category,
          startsAt: input.startsAt,
          ticketPriceCents: input.ticketPriceCents,
        },
        select: safeEventSelect,
      });
    });
  } catch (error) {
    handleEventConflictError(error);
  }
}

export async function softDeleteEvent(eventId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.event.findFirst({
      where: { id: eventId, deletedAt: null },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundError(EVENT_NOT_FOUND_MESSAGE);
    }

    await tx.event.update({
      where: { id: eventId },
      data: { deletedAt: new Date() },
    });
  });
}
