import { Router } from 'express';
import {
  getProfileController,
  loginController,
  registerController,
} from '../controllers/auth.controller';
import { authenticate } from '../middleware/authenticate';
import { validateBody } from '../middleware/validate';
import { loginSchema, registerSchema } from '../validators/auth.validator';

export function createAuthRouter(): Router {
  const router = Router();
  router.post('/register', validateBody(registerSchema), registerController);
  router.post('/login', validateBody(loginSchema), loginController);
  router.get('/me', authenticate, getProfileController);
  return router;
}
