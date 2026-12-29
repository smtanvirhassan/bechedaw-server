import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(404, 'Requested API endpoint not found'));
}

export function globalErrorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.details ? { errors: err.details } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    const formatted = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    res.status(400).json({
      success: false,
      message: formatted[0]?.message || 'Validation failed',
      errors: formatted,
    });
    return;
  }

  // MongoDB duplicate key error
  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  ) {
    const keyValue = (err as { keyValue?: Record<string, unknown> }).keyValue;
    const field = keyValue ? Object.keys(keyValue)[0] : 'field';
    res.status(409).json({
      success: false,
      message: `Duplicate value for ${field}`,
    });
    return;
  }

  // Mongoose cast error (invalid ObjectId)
  if (err instanceof Error && err.name === 'CastError') {
    res.status(400).json({
      success: false,
      message: 'Invalid identifier format',
    });
    return;
  }

  const message =
    err instanceof Error && env.nodeEnv !== 'production'
      ? err.message
      : 'Internal server error';

  console.error('[error]', err instanceof Error ? err.message : 'Unknown error');
  res.status(500).json({
    success: false,
    message,
  });
}
