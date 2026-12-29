import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { toNodeHandler } from 'better-auth/node';
import { getAuth } from './config/auth.js';
import { env } from './config/env.js';
import {
  globalErrorHandler,
  notFoundHandler,
} from './middlewares/error.middleware.js';
import { PaymentController } from './modules/payment/payment.controller.js';
import { apiRouter } from './routes/index.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (env.trustedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    })
  );

  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  // 1. Stripe raw-body webhook MUST come before express.json()
  app.post(
    '/api/payments/webhook',
    express.raw({ type: 'application/json' }),
    PaymentController.stripeWebhook
  );

  // 2. BetterAuth catch-all MUST come before express.json()
  app.all('/api/auth/*', (req, res) => {
    const handler = toNodeHandler(getAuth());
    return handler(req, res);
  });

  // 3. Body parsers & cookies for application routes
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  app.get('/health', (_req, res) => {
    res.status(200).json({
      success: true,
      service: 'bechedaw-server',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      success: true,
      service: 'bechedaw-server',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api', apiRouter);

  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}
