import { Router } from 'express';
import { createHealthController } from '../controllers/health.controller';

export function createHealthRouter(timeoutMs?: number): Router {
  const router = Router();
  router.get('/', createHealthController(timeoutMs));
  return router;
}
