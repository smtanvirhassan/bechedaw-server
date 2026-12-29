import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import { CategoryController } from './category.controller.js';
import {
  categoryIdParamSchema,
  createCategorySchema,
  updateCategorySchema,
} from './category.validation.js';

const router = Router();

router.get('/', CategoryController.listPublic);
router.get('/admin/all', requireAuth, requireRole('admin'), CategoryController.adminListAll);
router.get(
  '/:id',
  validateRequest({ params: categoryIdParamSchema }),
  CategoryController.getById
);

router.post(
  '/',
  requireAuth,
  requireRole('admin'),
  validateRequest({ body: createCategorySchema }),
  CategoryController.create
);
router.patch(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validateRequest({ params: categoryIdParamSchema, body: updateCategorySchema }),
  CategoryController.update
);
router.delete(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validateRequest({ params: categoryIdParamSchema }),
  CategoryController.remove
);

export const categoryRoutes = router;
