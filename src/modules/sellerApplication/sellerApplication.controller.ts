import type { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync.js';
import { sendResponse } from '../../utils/sendResponse.js';
import { SellerApplicationService } from './sellerApplication.service.js';

export const SellerApplicationController = {
  submit: catchAsync(async (req: Request, res: Response) => {
    const data = await SellerApplicationService.submitApplication(req.user!.id, req.body);
    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: 'Seller application submitted for admin review',
      data,
    });
  }),

  getMine: catchAsync(async (req: Request, res: Response) => {
    const data = await SellerApplicationService.getMyApplication(req.user!.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Seller application status fetched',
      data,
    });
  }),

  adminList: catchAsync(async (req: Request, res: Response) => {
    const data = await SellerApplicationService.adminListApplications(
      req.query.status as string | undefined
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Seller applications fetched',
      data,
    });
  }),

  adminApprove: catchAsync(async (req: Request, res: Response) => {
    const data = await SellerApplicationService.adminApproveApplication(
      req.user!.id,
      req.params.id
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Seller application approved',
      data,
    });
  }),

  adminReject: catchAsync(async (req: Request, res: Response) => {
    const data = await SellerApplicationService.adminRejectApplication(
      req.user!.id,
      req.params.id,
      req.body.reason
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Seller application rejected',
      data,
    });
  }),
};
