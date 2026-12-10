import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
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

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
