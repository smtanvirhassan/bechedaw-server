import { Router } from 'express';
import {
  requireApprovedSeller,
  requireAuth,
  requireRole,
} from '../../middlewares/auth.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import { PaymentController } from './payment.controller.js';
import { verifySessionSchema } from './payment.validation.js';

const router = Router();

// Stripe return callback (verifies session server-side then redirects to client)
router.get('/stripe/callback', PaymentController.stripeCallback);

// Authenticated manual/fallback verification endpoint
router.post(
  '/verify',
  requireAuth,
  validateRequest({ body: verifySessionSchema }),
  PaymentController.verifySession
);

// Payment history for all three dashboards
router.get('/my-payments', requireAuth, PaymentController.getBuyerPayments);
router.get(
  '/seller-payments',
  requireAuth,
  requireApprovedSeller,
  PaymentController.getSellerPayments
);
router.get(
  '/admin/transactions',
  requireAuth,
  requireRole('admin'),
  PaymentController.adminTransactions
);

export const paymentRoutes = router;
