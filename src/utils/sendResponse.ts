import type { Response } from 'express';

interface ApiResponse<T> {
  statusCode: number;
  success: boolean;
  message: string;
  meta?: Record<string, unknown>;
  data?: T;
}

export function sendResponse<T>(res: Response, payload: ApiResponse<T>): void {
  res.status(payload.statusCode).json({
    success: payload.success,
    message: payload.message,
    ...(payload.meta ? { meta: payload.meta } : {}),
    ...(payload.data !== undefined ? { data: payload.data } : {}),
  });
}
