import { Router } from 'express';
import {
  cancelBookingController,
  getMyBookingsController,
} from '../controllers/booking.controller';
import { authenticate } from '../middleware/authenticate';
import { validateParams } from '../middleware/validate';
import { bookingIdParamSchema } from '../validators/booking.validator';

/**
 * Create router for booking history and owner-only booking cancellation endpoints.
 */
export function createBookingRouter(): Router {
  const router = Router();

  router.get('/me', authenticate, getMyBookingsController);

  router.post(
    '/:id/cancel',
    authenticate,
    validateParams(bookingIdParamSchema),
    cancelBookingController,
  );

  return router;
}
