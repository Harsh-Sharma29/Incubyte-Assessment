import { BookingStatus } from '@prisma/client';
import { prisma } from '../database/prisma';
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors';
import { MAX_PG_INT32 } from '../validators/booking.validator';

export interface BookingDto {
  id: string;
  eventId: string;
  tickets: number;
  ticketPriceCents: number;
  totalPriceCents: number;
  status: BookingStatus;
  bookedAt: Date;
}

interface LockedBookingEventRow {
  id: string;
  startsAt: Date;
  ticketPriceCents: number;
  availableSeats: number;
  deletedAt: Date | null;
}

/**
 * Book one or more tickets for an event atomically inside a PostgreSQL transaction.
 * Acquires a row-level FOR UPDATE lock on the target Event row so concurrent bookings
 * cannot read stale seat counts or oversell capacity.
 */
export async function bookTickets(
  eventId: string,
  userId: string,
  tickets: number,
): Promise<BookingDto> {
  if (!Number.isInteger(tickets) || tickets < 1 || tickets > MAX_PG_INT32) {
    throw new ValidationError('Invalid ticket quantity');
  }

  return prisma.$transaction(async (tx) => {
    const lockedRows = await tx.$queryRaw<LockedBookingEventRow[]>`
      SELECT
        id,
        starts_at AS "startsAt",
        ticket_price_cents AS "ticketPriceCents",
        available_seats AS "availableSeats",
        deleted_at AS "deletedAt"
      FROM "events"
      WHERE id = ${eventId}::uuid
      FOR UPDATE
    `;

    const lockedEvent = lockedRows[0];
    if (!lockedEvent || lockedEvent.deletedAt !== null) {
      throw new NotFoundError('Event not found');
    }

    const now = new Date();
    const startsAtMs = new Date(lockedEvent.startsAt).getTime();
    if (startsAtMs <= now.getTime()) {
      throw new ConflictError(
        'Cannot book tickets for an event that has already started',
        'EVENT_ALREADY_STARTED',
      );
    }

    if (lockedEvent.availableSeats <= 0 || tickets > lockedEvent.availableSeats) {
      throw new ConflictError('Not enough seats available', 'INSUFFICIENT_SEATS');
    }

    const totalPriceCents = lockedEvent.ticketPriceCents * tickets;
    if (!Number.isSafeInteger(totalPriceCents) || totalPriceCents > MAX_PG_INT32) {
      throw new ValidationError(
        'Total booking price exceeds supported integer limits',
        [],
        'NUMERIC_OVERFLOW',
      );
    }

    await tx.event.update({
      where: { id: lockedEvent.id },
      data: {
        availableSeats: {
          decrement: tickets,
        },
      },
    });

    return tx.booking.create({
      data: {
        userId,
        eventId: lockedEvent.id,
        tickets,
        ticketPriceCents: lockedEvent.ticketPriceCents,
        totalPriceCents,
        status: BookingStatus.CONFIRMED,
        bookedAt: now,
        cancelledAt: null,
      },
      select: {
        id: true,
        eventId: true,
        tickets: true,
        ticketPriceCents: true,
        totalPriceCents: true,
        status: true,
        bookedAt: true,
      },
    });
  });
}
