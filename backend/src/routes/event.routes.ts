import { UserRole } from '@prisma/client';
import { Router } from 'express';
import {
  createEventController,
  deleteEventController,
  listEventsController,
  updateEventController,
} from '../controllers/event.controller';
import { authenticate } from '../middleware/authenticate';
import { authorizeRole } from '../middleware/authorizeRole';
import { validateBody, validateParams } from '../middleware/validate';
import {
  createEventSchema,
  eventIdParamSchema,
  updateEventSchema,
} from '../validators/event.validator';

export function createEventRouter(): Router {
  const router = Router();

  router.get('/', authenticate, listEventsController);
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

  return router;
}
