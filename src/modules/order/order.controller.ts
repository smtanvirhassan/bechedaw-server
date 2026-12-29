import type { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync.js';
import { sendResponse } from '../../utils/sendResponse.js';
import { OrderService } from './order.service.js';

export const OrderController = {
  checkout: catchAsync(async (req: Request, res: Response) => {
    const data = await OrderService.createCheckoutOrder(
      req.user!.id,
      req.user!.email,
      req.body
    );
    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: 'Checkout session created successfully',
      data,
    });
  }),

  retryPay: catchAsync(async (req: Request, res: Response) => {
    const data = await OrderService.retryPaymentForOrder(
      req.user!.id,
      req.user!.email,
      req.params.id
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Checkout session created successfully',
      data,
    });
  }),

  myPurchases: catchAsync(async (req: Request, res: Response) => {
    const data = await OrderService.getMyPurchases(req.user!.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Orders fetched successfully',
      data,
    });
  }),

  mySales: catchAsync(async (req: Request, res: Response) => {
    const data = await OrderService.getMySales(req.user!.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Sales orders fetched successfully',
      data,
    });
  }),

  getDetails: catchAsync(async (req: Request, res: Response) => {
    const data = await OrderService.getOrderDetails(req.params.id, {
      id: req.user!.id,
      role: req.user!.role,
    });
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Order details fetched successfully',
      data,
    });
  }),

  markShipped: catchAsync(async (req: Request, res: Response) => {
    const data = await OrderService.sellerMarkShipped(req.user!.id, req.params.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Order marked as shipped',
      data,
    });
  }),

  sellerMarkDelivered: catchAsync(async (req: Request, res: Response) => {
    const data = await OrderService.sellerMarkDelivered(req.user!.id, req.params.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Order marked as delivered',
      data,
    });
  }),

  buyerMarkDelivered: catchAsync(async (req: Request, res: Response) => {
    const data = await OrderService.buyerMarkDelivered(req.user!.id, req.params.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Order confirmed as delivered',
      data,
    });
  }),

  cancelPending: catchAsync(async (req: Request, res: Response) => {
    const data = await OrderService.buyerCancelPendingOrder(req.user!.id, req.params.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Pending order cancelled',
      data,
    });
  }),

  adminList: catchAsync(async (req: Request, res: Response) => {
    const data = await OrderService.adminListOrders({
      search: req.query.search as string | undefined,
      status: req.query.status as string | undefined,
      paymentStatus: req.query.paymentStatus as string | undefined,
      startDate: req.query.startDate as string | undefined,
      endDate: req.query.endDate as string | undefined,
    });
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Platform orders fetched successfully',
      data,
    });
  }),

  adminRefund: catchAsync(async (req: Request, res: Response) => {
    const data = await OrderService.adminRefundOrder(req.params.id, req.body);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Order refunded successfully',
      data,
    });
  }),
};
