import { BookingStatus } from '@prisma/client';
import { prisma } from '../database/prisma';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../utils/errors';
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

export interface MyBookingEventDto {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: Date;
}

export interface MyBookingDto extends BookingDto {
  cancelledAt: Date | null;
  event: MyBookingEventDto;
}

export interface CancelledBookingDto extends BookingDto {
  cancelledAt: Date | null;
}

interface LockedBookingEventRow {
  id: string;
  startsAt: Date;
  ticketPriceCents: number;
  availableSeats: number;
  deletedAt: Date | null;
}

interface LockedCancelBookingRow {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  status: BookingStatus;
}

interface LockedCancelEventRow {
  id: string;
  startsAt: Date;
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

/**
 * Retrieve all bookings (confirmed and cancelled) for the authenticated user,
 * preserving historical price snapshots and soft-deleted event metadata.
 */
export async function getMyBookings(userId: string): Promise<MyBookingDto[]> {
  return prisma.booking.findMany({
    where: { userId },
    orderBy: [{ bookedAt: 'desc' }, { id: 'asc' }],
    select: {
      id: true,
      eventId: true,
      tickets: true,
      ticketPriceCents: true,
      totalPriceCents: true,
      bookedAt: true,
      status: true,
      cancelledAt: true,
      event: {
        select: {
          eventCode: true,
          name: true,
          venue: true,
          category: true,
          startsAt: true,
        },
      },
    },
  });
}

/**
 * Cancel a confirmed booking atomically for its original owner before the event starts.
 * Locks the Booking row and then the Event row with FOR UPDATE to guarantee that
 * concurrent cancellations never restore seats more than once.
 */
export async function cancelBooking(
  bookingId: string,
  userId: string,
): Promise<CancelledBookingDto> {
  return prisma.$transaction(async (tx) => {
    const lockedBookings = await tx.$queryRaw<LockedCancelBookingRow[]>`
      SELECT
        id,
        user_id AS "userId",
        event_id AS "eventId",
        tickets,
        status
      FROM "bookings"
      WHERE id = ${bookingId}::uuid
      FOR UPDATE
    `;

    const lockedBooking = lockedBookings[0];
    if (!lockedBooking) {
      throw new NotFoundError('Booking not found');
    }

    if (lockedBooking.userId !== userId) {
      throw new ForbiddenError('You can only cancel your own bookings');
    }

    if (lockedBooking.status !== BookingStatus.CONFIRMED) {
      throw new ConflictError(
        'Booking has already been cancelled',
        'BOOKING_ALREADY_CANCELLED',
      );
    }

    const lockedEvents = await tx.$queryRaw<LockedCancelEventRow[]>`
      SELECT
        id,
        starts_at AS "startsAt"
      FROM "events"
      WHERE id = ${lockedBooking.eventId}::uuid
      FOR UPDATE
    `;

    const lockedEvent = lockedEvents[0];
    if (!lockedEvent) {
      throw new NotFoundError('Event not found');
    }

    const now = new Date();
    if (new Date(lockedEvent.startsAt).getTime() <= now.getTime()) {
      throw new ConflictError(
        'Cannot cancel a booking after the event has started',
        'EVENT_ALREADY_STARTED',
      );
    }

    await tx.event.update({
      where: { id: lockedBooking.eventId },
      data: {
        availableSeats: {
          increment: lockedBooking.tickets,
        },
      },
    });

    return tx.booking.update({
      where: { id: lockedBooking.id },
      data: {
        status: BookingStatus.CANCELLED,
        cancelledAt: now,
      },
      select: {
        id: true,
        eventId: true,
        tickets: true,
        ticketPriceCents: true,
        totalPriceCents: true,
        status: true,
        bookedAt: true,
        cancelledAt: true,
      },
    });
  });
}
