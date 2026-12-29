import type { SellerStatus, UserRole } from '../modules/user/user.model.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  sellerStatus: SellerStatus | null;
  isBanned: boolean;
  profileImage?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export {};
