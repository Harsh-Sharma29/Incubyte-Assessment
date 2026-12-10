import { type NextFunction, type Request, type Response } from 'express';
import { bookTickets } from '../services/booking.service';
import { UnauthorizedError } from '../utils/errors';
import { type BookTicketsInput } from '../validators/booking.validator';

/**
 * Handle POST /api/events/:id/book for an authenticated user.
 */
export async function bookTicketsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }

    const { tickets } = req.body as BookTicketsInput;
    const booking = await bookTickets(req.params.id, req.user.id, tickets);

    res.status(201).json({
      message: 'Tickets booked successfully',
      booking,
    });
  } catch (error) {
    next(error);
  }
}
