import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { createAuthRouter } from './routes/auth.routes';
import { createBookingRouter } from './routes/booking.routes';
import { createEventRouter } from './routes/event.routes';
import { createHealthRouter } from './routes/health.routes';

export interface AppOptions {
  corsOrigin?: string;
  healthCheckTimeoutMs?: number;
}

export function createApp(options: AppOptions = {}): Express {
  const app = express();
  const corsOrigin = options.corsOrigin ?? process.env.CORS_ORIGIN ?? 'http://localhost:5173';

  app.use(helmet());
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json());

  app.use('/api/health', createHealthRouter(options.healthCheckTimeoutMs));
  app.use('/api/auth', createAuthRouter());
  app.use('/api/events', createEventRouter());
  app.use('/api/bookings', createBookingRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
