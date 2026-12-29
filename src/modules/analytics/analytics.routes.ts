import { Router } from 'express';
import {
  requireApprovedSeller,
  requireAuth,
  requireRole,
} from '../../middlewares/auth.middleware.js';
import { AnalyticsController } from './analytics.controller.js';

const router = Router();

router.get('/user', requireAuth, AnalyticsController.userOverview);
router.get(
  '/seller',
  requireAuth,
  requireApprovedSeller,
  AnalyticsController.sellerOverview
);
router.get('/admin', requireAuth, requireRole('admin'), AnalyticsController.adminOverview);

export const analyticsRoutes = router;
