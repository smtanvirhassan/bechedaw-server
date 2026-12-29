import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import { AiController } from './ai.controller.js';
import { chatRequestSchema } from './ai.validation.js';

const router = Router();

const aiRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'You have reached the Bechedaw Assistant rate limit. Please wait a few minutes.',
  },
});

router.post(
  '/chat',
  aiRateLimiter,
  validateRequest({ body: chatRequestSchema }),
  AiController.chat
);

export const aiRoutes = router;
