import type { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync.js';
import { sendResponse } from '../../utils/sendResponse.js';
import { AnalyticsService } from './analytics.service.js';

export const AnalyticsController = {
  userOverview: catchAsync(async (req: Request, res: Response) => {
    const data = await AnalyticsService.getUserOverview(req.user!.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'User analytics fetched successfully',
      data,
    });
  }),

  sellerOverview: catchAsync(async (req: Request, res: Response) => {
    const data = await AnalyticsService.getSellerOverview(req.user!.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Seller analytics fetched successfully',
      data,
    });
  }),

  adminOverview: catchAsync(async (_req: Request, res: Response) => {
    const data = await AnalyticsService.getAdminOverview();
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Admin platform analytics fetched successfully',
      data,
    });
  }),
};
