import type { NextFunction, Request, Response } from 'express';
import {
  addSeatsToEvent,
  createEvent,
  listUpcomingEvents,
  searchEvents,
  softDeleteEvent,
  updateEvent,
} from '../services/event.service';
import { UnauthorizedError } from '../utils/errors';
import type {
  AddSeatsInput,
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput,
} from '../validators/event.validator';

export async function createEventController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }

    const event = await createEvent(req.body as CreateEventInput, req.user.id);
    res.status(201).json({
      message: 'Event created successfully',
      event,
    });
  } catch (error) {
    next(error);
  }
}

export async function listEventsController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const events = await listUpcomingEvents();
    res.status(200).json({ events });
  } catch (error) {
    next(error);
  }
}

export async function searchEventsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const events = await searchEvents(req.query as unknown as SearchEventsQuery);
    res.status(200).json({ events });
  } catch (error) {
    next(error);
  }
}

export async function updateEventController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const event = await updateEvent(req.params.id, req.body as UpdateEventInput);
    res.status(200).json({
      message: 'Event updated successfully',
      event,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteEventController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await softDeleteEvent(req.params.id);
    res.status(200).json({
      message: 'Event deleted successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function addSeatsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { seats } = req.body as AddSeatsInput;
    const event = await addSeatsToEvent(req.params.id, seats);
    res.status(200).json({
      message: 'Seats added successfully',
      event,
    });
  } catch (error) {
    next(error);
  }
}
