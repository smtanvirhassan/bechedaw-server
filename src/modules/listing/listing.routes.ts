import { Router } from 'express';
import {
  optionalAuth,
  requireApprovedSeller,
  requireAuth,
  requireRole,
} from '../../middlewares/auth.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import { ListingController } from './listing.controller.js';
import {
  adminFeatureListingSchema,
  adminModerateListingSchema,
  createListingSchema,
  listingIdParamSchema,
  listingQuerySchema,
  updateListingSchema,
} from './listing.validation.js';

const router = Router();

// Public discovery routes (Challenge 2: MongoDB search, filter, sort, pagination)
router.get(
  '/',
  validateRequest({ query: listingQuerySchema }),
  ListingController.searchPublic
);
router.get('/featured', ListingController.getFeatured);
router.get('/locations', ListingController.getLocations);

// Seller routes (strictly approved sellers only)
router.get(
  '/seller/mine',
  requireAuth,
  requireApprovedSeller,
  ListingController.getSellerMine
);
router.post(
  '/',
  requireAuth,
  requireApprovedSeller,
  validateRequest({ body: createListingSchema }),
  ListingController.create
);

// Admin routes
router.get(
  '/admin/all',
  requireAuth,
  requireRole('admin'),
  validateRequest({ query: listingQuerySchema }),
  ListingController.adminList
);
router.patch(
  '/admin/:id/status',
  requireAuth,
  requireRole('admin'),
  validateRequest({ params: listingIdParamSchema, body: adminModerateListingSchema }),
  ListingController.adminModerate
);
router.patch(
  '/admin/:id/featured',
  requireAuth,
  requireRole('admin'),
  validateRequest({ params: listingIdParamSchema, body: adminFeatureListingSchema }),
  ListingController.adminToggleFeatured
);
router.delete(
  '/admin/:id',
  requireAuth,
  requireRole('admin'),
  validateRequest({ params: listingIdParamSchema }),
  ListingController.adminRemove
);

// Single listing routes
router.get(
  '/:id',
  optionalAuth,
  validateRequest({ params: listingIdParamSchema }),
  ListingController.getById
);
router.patch(
  '/:id',
  requireAuth,
  requireApprovedSeller,
  validateRequest({ params: listingIdParamSchema, body: updateListingSchema }),
  ListingController.update
);
router.delete(
  '/:id',
  requireAuth,
  requireApprovedSeller,
  validateRequest({ params: listingIdParamSchema }),
  ListingController.removeSeller
);

export const listingRoutes = router;
