import { Router } from 'express';
import { aiRoutes } from '../modules/ai/ai.routes.js';
import { analyticsRoutes } from '../modules/analytics/analytics.routes.js';
import { categoryRoutes } from '../modules/category/category.routes.js';
import { listingRoutes } from '../modules/listing/listing.routes.js';
import { notificationRoutes } from '../modules/notification/notification.routes.js';
import { orderRoutes } from '../modules/order/order.routes.js';
import { paymentRoutes } from '../modules/payment/payment.routes.js';
import { reviewRoutes } from '../modules/review/review.routes.js';
import { sellerApplicationRoutes } from '../modules/sellerApplication/sellerApplication.routes.js';
import { uploadRoutes } from '../modules/upload/upload.routes.js';
import { userRoutes } from '../modules/user/user.routes.js';

const router = Router();

router.use('/users', userRoutes);
router.use('/seller-applications', sellerApplicationRoutes);
router.use('/categories', categoryRoutes);
router.use('/listings', listingRoutes);
router.use('/orders', orderRoutes);
router.use('/payments', paymentRoutes);
router.use('/reviews', reviewRoutes);
router.use('/notifications', notificationRoutes);
router.use('/uploads', uploadRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/ai', aiRoutes);

export const apiRouter = router;
