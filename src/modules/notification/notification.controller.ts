import type { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync.js';
import { sendResponse } from '../../utils/sendResponse.js';
import { NotificationService } from './notification.service.js';

export const NotificationController = {
  getMine: catchAsync(async (req: Request, res: Response) => {
    const limit = Number(req.query.limit) || 30;
    const data = await NotificationService.listForUser(req.user!.id, limit);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Notifications fetched successfully',
      data,
    });
  }),

  markRead: catchAsync(async (req: Request, res: Response) => {
    const data = await NotificationService.markRead(req.user!.id, req.params.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Notification marked as read',
      data,
    });
  }),

  markAllRead: catchAsync(async (req: Request, res: Response) => {
    const data = await NotificationService.markAllRead(req.user!.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'All notifications marked as read',
      data,
    });
  }),
};
