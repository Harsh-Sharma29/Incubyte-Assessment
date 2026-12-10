import { Router } from 'express';
import { loginController, registerController } from '../controllers/auth.controller';
import { validateBody } from '../middleware/validate';
import { loginSchema, registerSchema } from '../validators/auth.validator';

export function createAuthRouter(): Router {
  const router = Router();
  router.post('/register', validateBody(registerSchema), registerController);
  router.post('/login', validateBody(loginSchema), loginController);
  return router;
}
