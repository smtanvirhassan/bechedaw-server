import type { Request, Response } from 'express';
import { env } from '../../config/env.js';
import { catchAsync } from '../../utils/catchAsync.js';
import { sendResponse } from '../../utils/sendResponse.js';
import { PaymentService } from './payment.service.js';

export const PaymentController = {
  stripeCallback: catchAsync(async (req: Request, res: Response) => {
    const sessionId = String(req.query.session_id || '');
    const orderId = String(req.query.orderId || '');
    const clientBase = env.clientUrl.replace(/\/$/, '');

    try {
      await PaymentService.verifyAndFinalizeStripeSession(sessionId, orderId);
      res.redirect(302, `${clientBase}/checkout/success?orderId=${encodeURIComponent(orderId)}`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Payment verification failed';
      res.redirect(
        302,
        `${clientBase}/checkout/cancel?orderId=${encodeURIComponent(orderId)}&error=${encodeURIComponent(msg)}`
      );
    }
  }),

  verifySession: catchAsync(async (req: Request, res: Response) => {
    const data = await PaymentService.verifyAndFinalizeStripeSession(
      req.body.sessionId,
      req.body.orderId
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Payment verified successfully',
      data,
    });
  }),

  stripeWebhook: catchAsync(async (req: Request, res: Response) => {
    const sig = req.headers['stripe-signature'] as string | undefined;
    const rawBody = req.body as Buffer;
    const data = await PaymentService.handleStripeWebhook(rawBody, sig);
    res.status(200).json(data);
  }),

  getBuyerPayments: catchAsync(async (req: Request, res: Response) => {
    const data = await PaymentService.getBuyerPaymentHistory(req.user!.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Payment history fetched successfully',
      data,
    });
  }),

  getSellerPayments: catchAsync(async (req: Request, res: Response) => {
    const data = await PaymentService.getSellerPaymentHistory(req.user!.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Seller payment history fetched successfully',
      data,
    });
  }),

  adminTransactions: catchAsync(async (req: Request, res: Response) => {
    const data = await PaymentService.adminListTransactions({
      status: req.query.status as string | undefined,
      search: req.query.search as string | undefined,
    });
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Transactions fetched successfully',
      data,
    });
  }),
};
