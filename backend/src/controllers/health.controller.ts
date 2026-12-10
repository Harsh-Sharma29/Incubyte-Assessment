import type { NextFunction, Request, Response } from 'express';
import { checkDatabaseHealth } from '../services/health.service';

export function createHealthController(timeoutMs?: number) {
  return async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const health = await checkDatabaseHealth(timeoutMs);
      const statusCode = health.status === 'ok' ? 200 : 503;
      res.status(statusCode).json(health);
    } catch (err) {
      next(err);
    }
  };
}
