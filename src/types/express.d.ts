import { Role } from '@prisma/client';
import { Permission } from '../config/permissions';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        name: string;
        role: Role;
        permissions: readonly Permission[];
      };
    }
  }
}

export {};
