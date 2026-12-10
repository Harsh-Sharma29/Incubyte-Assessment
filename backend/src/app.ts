import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';

export interface AppOptions {
  corsOrigin?: string;
}

export function createApp(options: AppOptions = {}): Express {
  const app = express();
  const corsOrigin = options.corsOrigin ?? process.env.CORS_ORIGIN ?? 'http://localhost:5173';

  app.use(helmet());
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json());

  return app;
}
