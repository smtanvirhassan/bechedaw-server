import { Router } from 'express';
import {
  requireApprovedSeller,
  requireAuth,
  requireRole,
} from '../../middlewares/auth.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import { OrderController } from './order.controller.js';
import {
  adminOrderQuerySchema,
  createCheckoutOrderSchema,
  orderIdParamSchema,
  refundOrderSchema,
} from './order.validation.js';

const router = Router();

// Buyer & Seller-as-Buyer routes
router.post(
  '/checkout',
  requireAuth,
  requireRole('user', 'seller'),
  validateRequest({ body: createCheckoutOrderSchema }),
  OrderController.checkout
);
router.get('/my-purchases', requireAuth, OrderController.myPurchases);
router.post(
  '/:id/pay',
  requireAuth,
  requireRole('user', 'seller'),
  validateRequest({ params: orderIdParamSchema }),
  OrderController.retryPay
);
router.patch(
  '/:id/deliver',
  requireAuth,
  validateRequest({ params: orderIdParamSchema }),
  OrderController.buyerMarkDelivered
);
router.patch(
  '/:id/cancel',
  requireAuth,
  validateRequest({ params: orderIdParamSchema }),
  OrderController.cancelPending
);

// Seller sales routes (approved sellers only)
router.get('/my-sales', requireAuth, requireApprovedSeller, OrderController.mySales);
router.patch(
  '/:id/ship',
  requireAuth,
  requireApprovedSeller,
  validateRequest({ params: orderIdParamSchema }),
  OrderController.markShipped
);
router.patch(
  '/:id/seller-deliver',
  requireAuth,
  requireApprovedSeller,
  validateRequest({ params: orderIdParamSchema }),
  OrderController.sellerMarkDelivered
);

// Admin orders & refunds
router.get(
  '/admin/all',
  requireAuth,
  requireRole('admin'),
  validateRequest({ query: adminOrderQuerySchema }),
  OrderController.adminList
);
router.post(
  '/admin/:id/refund',
  requireAuth,
  requireRole('admin'),
  validateRequest({ params: orderIdParamSchema, body: refundOrderSchema }),
  OrderController.adminRefund
);

// Single order detail (buyer, seller, or admin)
router.get(
  '/:id',
  requireAuth,
  validateRequest({ params: orderIdParamSchema }),
  OrderController.getDetails
);

export const orderRoutes = router;
