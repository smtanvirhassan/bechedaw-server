import { Router } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import {
  requireAuth,
  requireAuthOrSession,
} from '../../middlewares/auth.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import { UploadController } from './upload.controller.js';
import { nidFileParamSchema } from './upload.validation.js';

const router = Router();

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 8 },
});

const nidUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
});

const publicAvatarLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many uploads. Please try again shortly.' },
});

// Used during registration before session exists (rate-limited)
router.post(
  '/avatar',
  publicAvatarLimiter,
  imageUpload.single('file'),
  UploadController.uploadPublicImage
);

// Authenticated public image upload (listings, categories, profile updates)
router.post(
  '/image',
  requireAuth,
  imageUpload.single('file'),
  UploadController.uploadPublicImage
);

router.post(
  '/images',
  requireAuth,
  imageUpload.array('files', 8),
  UploadController.uploadMultipleImages
);

// Private NID/document upload to MongoDB GridFS (never public host)
router.post(
  '/nid',
  requireAuth,
  nidUpload.single('file'),
  UploadController.uploadPrivateNid
);

// Private NID streaming (only applicant or admin)
router.get(
  '/nid/:fileId',
  requireAuthOrSession,
  validateRequest({ params: nidFileParamSchema }),
  UploadController.streamPrivateNid
);

export const uploadRoutes = router;
