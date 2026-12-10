import type { AuthenticatedUserDto } from '../services/auth.service';

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUserDto;
    }
  }
}

export {};
