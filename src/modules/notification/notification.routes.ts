import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import { NotificationController } from './notification.controller.js';
import { notificationIdParamSchema } from './notification.validation.js';

const router = Router();

router.get('/', requireAuth, NotificationController.getMine);
router.patch('/read-all', requireAuth, NotificationController.markAllRead);
router.patch(
  '/:id/read',
  requireAuth,
  validateRequest({ params: notificationIdParamSchema }),
  NotificationController.markRead
);

export const notificationRoutes = router;
