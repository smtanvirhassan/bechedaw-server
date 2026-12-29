import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import { UserController } from './user.controller.js';
import {
  banUserSchema,
  listingIdParamSchema,
  registerSchema,
  suspendSellerSchema,
  updateProfileSchema,
  userIdParamSchema,
} from './user.validation.js';

const router = Router();

// Registration (Buy or Sell)
router.post('/register', validateRequest({ body: registerSchema }), UserController.register);

// Authenticated self routes
router.get('/me', requireAuth, UserController.getMe);
router.patch(
  '/me',
  requireAuth,
  validateRequest({ body: updateProfileSchema }),
  UserController.updateMe
);

// Wishlist
router.get('/me/wishlist', requireAuth, UserController.getWishlist);
router.post(
  '/me/wishlist/:listingId',
  requireAuth,
  validateRequest({ params: listingIdParamSchema }),
  UserController.toggleWishlist
);
router.delete(
  '/me/wishlist/:listingId',
  requireAuth,
  validateRequest({ params: listingIdParamSchema }),
  UserController.removeWishlist
);

// Admin User & Seller management
router.get('/admin/users', requireAuth, requireRole('admin'), UserController.adminListUsers);
router.get(
  '/admin/users/:id',
  requireAuth,
  requireRole('admin'),
  validateRequest({ params: userIdParamSchema }),
  UserController.adminGetUserDetails
);
router.patch(
  '/admin/users/:id/ban',
  requireAuth,
  requireRole('admin'),
  validateRequest({ params: userIdParamSchema, body: banUserSchema }),
  UserController.adminSetBanStatus
);
router.patch(
  '/admin/users/:id/promote',
  requireAuth,
  requireRole('admin'),
  validateRequest({ params: userIdParamSchema }),
  UserController.adminPromoteToSeller
);

router.get('/admin/sellers', requireAuth, requireRole('admin'), UserController.adminListSellers);
router.get(
  '/admin/sellers/:id',
  requireAuth,
  requireRole('admin'),
  validateRequest({ params: userIdParamSchema }),
  UserController.adminGetSellerDetails
);
router.patch(
  '/admin/sellers/:id/standing',
  requireAuth,
  requireRole('admin'),
  validateRequest({ params: userIdParamSchema, body: suspendSellerSchema }),
  UserController.adminUpdateSellerStanding
);

export const userRoutes = router;
