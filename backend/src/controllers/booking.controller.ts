import { type NextFunction, type Request, type Response } from 'express';
import { bookTickets, cancelBooking, getMyBookings } from '../services/booking.service';
import { UnauthorizedError } from '../utils/errors';
import { type BookTicketsInput } from '../validators/booking.validator';

function getAuthenticatedUserId(req: Request): string {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required');
  }

  return req.user.id;
}

/**
 * Handle POST /api/events/:id/book for an authenticated user.
 */
export async function bookTicketsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const { tickets } = req.body as BookTicketsInput;
    const booking = await bookTickets(req.params.id, userId, tickets);

    res.status(201).json({
      message: 'Tickets booked successfully',
      booking,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handle GET /api/bookings/me for an authenticated user.
 */
export async function getMyBookingsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const bookings = await getMyBookings(userId);

    res.status(200).json({ bookings });
  } catch (error) {
    next(error);
  }
}

/**
 * Handle POST /api/bookings/:id/cancel for the booking owner.
 */
export async function cancelBookingController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const booking = await cancelBooking(req.params.id, userId);

    res.status(200).json({
      message: 'Booking cancelled successfully',
      booking,
    });
  } catch (error) {
    next(error);
  }
}
