import { Router } from 'express';
import { registerController } from '../controllers/auth.controller';
import { validateBody } from '../middleware/validate';
import { registerSchema } from '../validators/auth.validator';

export function createAuthRouter(): Router {
  const router = Router();
  router.post('/register', validateBody(registerSchema), registerController);
  return router;
}
