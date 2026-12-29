import type { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync.js';
import { sendResponse } from '../../utils/sendResponse.js';
import { ReviewService } from './review.service.js';

export const ReviewController = {
  create: catchAsync(async (req: Request, res: Response) => {
    const data = await ReviewService.createReview(req.user!.id, req.body);
    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: 'Review submitted successfully',
      data,
    });
  }),

  getMine: catchAsync(async (req: Request, res: Response) => {
    const data = await ReviewService.getMyReviews(req.user!.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Your reviews fetched successfully',
      data,
    });
  }),

  getSellerReviews: catchAsync(async (req: Request, res: Response) => {
    const data = await ReviewService.getSellerReviewsAndTrust(req.params.sellerId);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Seller reviews fetched successfully',
      data,
    });
  }),

  getTestimonials: catchAsync(async (req: Request, res: Response) => {
    const limit = Number(req.query.limit) || 6;
    const data = await ReviewService.getPublicTestimonials(limit);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Testimonials fetched successfully',
      data,
    });
  }),

  adminList: catchAsync(async (_req: Request, res: Response) => {
    const data = await ReviewService.adminListReviews();
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'All reviews fetched successfully',
      data,
    });
  }),

  adminDelete: catchAsync(async (req: Request, res: Response) => {
    const data = await ReviewService.adminDeleteReview(req.params.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Review removed successfully',
      data,
    });
  }),
};
