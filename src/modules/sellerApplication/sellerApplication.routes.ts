import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import { SellerApplicationController } from './sellerApplication.controller.js';
import {
  applicationIdParamSchema,
  createSellerApplicationSchema,
  rejectApplicationSchema,
} from './sellerApplication.validation.js';

const router = Router();

router.post(
  '/',
  requireAuth,
  requireRole('user', 'seller'),
  validateRequest({ body: createSellerApplicationSchema }),
  SellerApplicationController.submit
);
router.get('/me', requireAuth, SellerApplicationController.getMine);

// Admin moderation
router.get('/', requireAuth, requireRole('admin'), SellerApplicationController.adminList);
router.patch(
  '/:id/approve',
  requireAuth,
  requireRole('admin'),
  validateRequest({ params: applicationIdParamSchema }),
  SellerApplicationController.adminApprove
);
router.patch(
  '/:id/reject',
  requireAuth,
  requireRole('admin'),
  validateRequest({ params: applicationIdParamSchema, body: rejectApplicationSchema }),
  SellerApplicationController.adminReject
);

export const sellerApplicationRoutes = router;
