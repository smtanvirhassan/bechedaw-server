import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import { ReviewController } from './review.controller.js';
import {
  createReviewSchema,
  reviewIdParamSchema,
  sellerIdParamSchema,
} from './review.validation.js';

const router = Router();

router.get('/testimonials', ReviewController.getTestimonials);
router.get(
  '/seller/:sellerId',
  validateRequest({ params: sellerIdParamSchema }),
  ReviewController.getSellerReviews
);

router.post(
  '/',
  requireAuth,
  validateRequest({ body: createReviewSchema }),
  ReviewController.create
);
router.get('/mine', requireAuth, ReviewController.getMine);

// Admin moderation
router.get('/admin/all', requireAuth, requireRole('admin'), ReviewController.adminList);
router.delete(
  '/admin/:id',
  requireAuth,
  requireRole('admin'),
  validateRequest({ params: reviewIdParamSchema }),
  ReviewController.adminDelete
);

export const reviewRoutes = router;
