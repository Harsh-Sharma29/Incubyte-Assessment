import { UserRole } from '@prisma/client';
import { Router } from 'express';
import {
  addSeatsController,
  createEventController,
  deleteEventController,
  listEventsController,
  searchEventsController,
  updateEventController,
} from '../controllers/event.controller';
import { bookTicketsController } from '../controllers/booking.controller';
import { authenticate } from '../middleware/authenticate';
import { authorizeRole } from '../middleware/authorizeRole';
import { validateBody, validateParams, validateQuery } from '../middleware/validate';
import { bookTicketsSchema } from '../validators/booking.validator';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../validators/event.validator';

export function createEventRouter(): Router {
  const router = Router();

  router.get('/', authenticate, listEventsController);
  router.get(
    '/search',
    authenticate,
    validateQuery(searchEventsQuerySchema),
    searchEventsController,
  );
  router.post(
    '/',
    authenticate,
    authorizeRole(UserRole.ADMIN),
    validateBody(createEventSchema),
    createEventController,
  );
  router.put(
    '/:id',
    authenticate,
    authorizeRole(UserRole.ADMIN),
    validateParams(eventIdParamSchema),
    validateBody(updateEventSchema),
    updateEventController,
  );
  router.delete(
    '/:id',
    authenticate,
    authorizeRole(UserRole.ADMIN),
    validateParams(eventIdParamSchema),
    deleteEventController,
  );
  router.post(
    '/:id/add-seats',
    authenticate,
    authorizeRole(UserRole.ADMIN),
    validateParams(eventIdParamSchema),
    validateBody(addSeatsSchema),
    addSeatsController,
  );

  router.post(
    '/:id/book',
    authenticate,
    validateParams(eventIdParamSchema),
    validateBody(bookTicketsSchema),
    bookTicketsController,
  );

  return router;
}
