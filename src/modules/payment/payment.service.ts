import { Types } from 'mongoose';
import type Stripe from 'stripe';
import { env } from '../../config/env.js';
import { getStripe } from '../../config/stripe.js';
import { AppError } from '../../utils/AppError.js';
import { ListingModel } from '../listing/listing.model.js';
import { NotificationService } from '../notification/notification.service.js';
import { OrderModel, type IOrder } from '../order/order.model.js';
import { PaymentModel } from './payment.model.js';

export const PaymentService = {
  async createCheckoutSessionForOrder(order: IOrder, buyerEmail: string) {
    const stripe = getStripe();

    if (order.status === 'cancelled' || order.status === 'refunded') {
      throw new AppError(400, 'Cannot initiate payment for a cancelled or refunded order');
    }
    if (order.paymentStatus === 'paid') {
      throw new AppError(409, 'This order has already been paid');
    }

    // Verify listing is still available & approved right before Stripe redirect
    const listing = await ListingModel.findOne({
      _id: order.listingId,
      isDeleted: false,
      status: { $in: ['approved', 'active'] },
    }).lean();

    if (!listing) {
      throw new AppError(409, 'This listing is no longer available for purchase');
    }

    const alreadyPaidForListing = await OrderModel.exists({
      listingId: order.listingId,
      paymentStatus: 'paid',
    });
    if (alreadyPaidForListing) {
      throw new AppError(409, 'This listing has already been sold to another buyer');
    }

    // Strictly use database price (BDT in paisa = amount * 100)
    const unitAmountPaisa = Math.round(order.amount * 100);
    // Stripe requires a minimum charge of 50 USD cents. For BDT that currently converts
    // to ~62 BDT, so reject smaller amounts up-front with a clear message instead of
    // letting Stripe throw (and never create a Stripe session for them).
    const minOnlineCheckoutBdt = 62;
    if (unitAmountPaisa < minOnlineCheckoutBdt * 100) {
      throw new AppError(
        400,
        `Minimum online checkout amount is ${minOnlineCheckoutBdt} BDT`
      );
    }

    const basePublicUrl = env.clientUrl.replace(/\/$/, '');
    const successUrl = `${basePublicUrl}/api/payments/stripe/callback?session_id={CHECKOUT_SESSION_ID}&orderId=${order._id}`;
    const cancelUrl = `${basePublicUrl}/checkout/cancel?orderId=${order._id}`;

    let session;
    try {
      session = await stripe.checkout.sessions.create({
        mode: 'payment',
        customer_email: buyerEmail,
        payment_method_types: ['card'],
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: 'bdt',
              unit_amount: unitAmountPaisa,
              product_data: {
                name: order.listingSnapshot.title,
                description: `Pre-owned (${order.listingSnapshot.condition}) — ${order.listingSnapshot.location}`,
                ...(order.listingSnapshot.image
                  ? { images: [order.listingSnapshot.image] }
                  : {}),
              },
            },
          },
        ],
        metadata: {
          orderId: String(order._id),
          listingId: String(order.listingId),
          buyerId: String(order.buyerId),
          sellerId: String(order.sellerId),
        },
        success_url: successUrl,
        cancel_url: cancelUrl,
      });
    } catch (error) {
      // Stripe can still reject amounts near the minimum if the BDT/USD exchange rate
      // moves. Expose a clean 400 instead of an internal 500.
      if ((error as { code?: string }).code === 'amount_too_small') {
        throw new AppError(
          400,
          'This amount is below the minimum supported by Stripe online checkout'
        );
      }
      throw error;
    }

    await OrderModel.findByIdAndUpdate(order._id, {
      $set: { stripeSessionId: session.id },
    });

    return {
      sessionId: session.id,
      checkoutUrl: session.url,
    };
  },

  /**
   * Idempotent server-side Stripe session verification.
   * Safe to call from both redirect callback and Stripe webhook.
   */
  async verifyAndFinalizeStripeSession(sessionId: string, expectedOrderId?: string) {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['payment_intent'],
    });

    const orderId = expectedOrderId || session.metadata?.orderId;
    if (!orderId || !Types.ObjectId.isValid(orderId)) {
      throw new AppError(400, 'Invalid or missing order reference in Stripe session');
    }

    if (session.metadata?.orderId && session.metadata.orderId !== orderId) {
      throw new AppError(400, 'Stripe session does not match the specified order');
    }

    const order = await OrderModel.findById(orderId);
    if (!order) {
      throw new AppError(404, 'Order not found');
    }

    // Idempotency fast path: already verified & paid
    if (order.paymentStatus === 'paid') {
      const existingPayment = await PaymentModel.findOne({
        orderId: order._id,
        status: 'paid',
      }).lean();
      return { order: order.toObject(), payment: existingPayment, alreadyProcessed: true };
    }

    const paymentIntent =
      typeof session.payment_intent === 'object' && session.payment_intent
        ? (session.payment_intent as Stripe.PaymentIntent)
        : null;
    const transactionId =
      paymentIntent?.id ||
      (typeof session.payment_intent === 'string' ? session.payment_intent : session.id);

    // Check Stripe payment status
    if (session.payment_status !== 'paid') {
      await PaymentModel.findOneAndUpdate(
        { transactionId },
        {
          $setOnInsert: {
            orderId: order._id,
            transactionId,
            amount: order.amount,
            method: 'stripe',
            status: 'failed',
            gatewayResponse: {
              sessionId: session.id,
              paymentStatus: session.payment_status,
            },
          },
        },
        { upsert: true, new: true }
      );
      if (order.status === 'pending') {
        order.paymentStatus = 'failed';
        await order.save();
      }
      throw new AppError(402, 'Stripe payment was not completed');
    }

    // Verify paid amount matches DB order amount exactly
    const expectedPaisa = Math.round(order.amount * 100);
    if (session.amount_total !== expectedPaisa) {
      throw new AppError(400, 'Verified Stripe payment amount does not match order total');
    }

    // Atomically claim THIS order for finalization. The Stripe webhook and the
    // browser redirect callback can arrive at the same time (and Stripe may retry
    // webhooks, or run multiple `stripe listen` forwarders). Only the invocation
    // that flips the order from unpaid -> paid may proceed, so a concurrent
    // verification of the SAME order can never treat it as "another buyer" and
    // auto-refund an order that was just legitimately confirmed.
    const claimedOrder = await OrderModel.findOneAndUpdate(
      {
        _id: order._id,
        paymentStatus: { $ne: 'paid' },
        status: { $nin: ['cancelled', 'refunded'] },
      },
      {
        $set: {
          paymentStatus: 'paid',
          status: 'confirmed',
          stripeSessionId: session.id,
        },
      },
      { new: true }
    );

    const autoRefundMessage =
      'This item was just purchased by another buyer. Your payment has been automatically refunded.';
    let shouldRefund = false;

    if (!claimedOrder) {
      const freshOrder = await OrderModel.findById(order._id).lean();
      if (freshOrder?.paymentStatus === 'paid') {
        // Already verified & finalized by a concurrent callback/webhook -> idempotent no-op
        const existingPayment = await PaymentModel.findOne({
          orderId: order._id,
          status: 'paid',
        }).lean();
        return { order: freshOrder, payment: existingPayment, alreadyProcessed: true };
      }
      if (freshOrder?.paymentStatus === 'refunded') {
        // This payment was already auto-refunded by an earlier attempt (e.g. webhook
        // retry) -> terminal outcome, no duplicate refund or notification.
        throw new AppError(409, autoRefundMessage);
      }
      // The order was cancelled/refunded before this payment completed (e.g. another
      // buyer purchased the listing first, or the buyer cancelled the order while the
      // Stripe tab was still open) -> automatically refund this payment below.
      shouldRefund = true;
    } else {
      // Claim the listing atomically (only if still available for purchase).
      // If this fails, the listing was sold to another buyer -> auto-refund below.
      const claimedListing = await ListingModel.findOneAndUpdate(
        {
          _id: order.listingId,
          isDeleted: false,
          status: { $in: ['approved', 'active'] },
        },
        { $set: { status: 'sold', isFeatured: false } },
        { new: true }
      );
      if (!claimedListing) shouldRefund = true;
    }

    if (shouldRefund) {
      // Listing was sold concurrently (or the order was already cancelled) ->
      // automatically refund this buyer!
      if (paymentIntent?.id) {
        try {
          await stripe.refunds.create({ payment_intent: paymentIntent.id });
        } catch (refundError) {
          // Webhook retries / duplicate verifications can reach here after the
          // charge was already refunded; treat that as success (idempotent).
          const refundMessage = refundError instanceof Error ? refundError.message : '';
          if (!/already (been )?refunded/i.test(refundMessage)) throw refundError;
        }
      }

      const refundedPayment = await PaymentModel.findOneAndUpdate(
        { transactionId },
        {
          $set: {
            orderId: order._id,
            transactionId,
            amount: order.amount,
            method: 'stripe',
            status: 'refunded',
            gatewayResponse: {
              sessionId: session.id,
              reason: 'Listing already sold concurrently; auto-refunded',
            },
          },
        },
        { upsert: true, new: true }
      );

      // Atomically flip the order to cancelled/refunded; only the invocation that
      // performs the flip sends the buyer notification (prevents duplicates when
      // webhook + callback verify a stale payment at the same time).
      const newlyRefundedOrder = await OrderModel.findOneAndUpdate(
        { _id: order._id, paymentStatus: { $ne: 'refunded' } },
        { $set: { status: 'cancelled', paymentStatus: 'refunded' } },
        { new: true }
      );

      if (newlyRefundedOrder) {
        await NotificationService.create({
          userId: order.buyerId,
          type: 'refund_processed',
          title: 'Item Already Sold — Payment Refunded',
          message: `"${order.listingSnapshot.title}" was purchased moments earlier. Your payment of ৳${order.amount.toLocaleString()} has been automatically refunded.`,
          link: `/dashboard/user/orders/${order._id}`,
        });
      }

      void refundedPayment;
      throw new AppError(409, autoRefundMessage);
    }

    // Idempotent payment record creation/update. $set heals a stale `failed` record
    // left by an earlier 402 verification attempt for the same Stripe PaymentIntent.
    const payment = await PaymentModel.findOneAndUpdate(
      { transactionId },
      {
        $set: {
          orderId: order._id,
          amount: order.amount,
          method: 'stripe',
          status: 'paid',
          gatewayResponse: {
            sessionId: session.id,
            paymentIntentId: paymentIntent?.id || null,
            currency: session.currency,
            paymentStatus: session.payment_status,
            customerEmail: session.customer_details?.email || null,
          },
        },
        $setOnInsert: { transactionId },
      },
      { upsert: true, new: true }
    ).lean();

    // Cancel any other unpaid pending orders for this now-sold listing
    await OrderModel.updateMany(
      {
        listingId: order.listingId,
        _id: { $ne: order._id },
        paymentStatus: 'unpaid',
        status: 'pending',
      },
      { $set: { status: 'cancelled' } }
    );

    // Notify buyer and seller
    await Promise.all([
      NotificationService.create({
        userId: order.buyerId,
        type: 'payment_success',
        title: 'Payment Confirmed!',
        message: `Your payment of ৳${order.amount.toLocaleString()} for "${order.listingSnapshot.title}" succeeded. Your order is confirmed.`,
        link: `/dashboard/user/orders/${order._id}`,
      }),
      NotificationService.create({
        userId: order.sellerId,
        type: 'order_placed',
        title: 'New Paid Order Received!',
        message: `Your listing "${order.listingSnapshot.title}" has been purchased for ৳${order.amount.toLocaleString()}. Please prepare shipment.`,
        link: `/dashboard/seller/sales`,
      }),
    ]);

    if (!claimedOrder) {
      // Unreachable: every null-claim path returned or threw above.
      throw new AppError(500, 'Order finalization state was lost');
    }

    return { order: claimedOrder.toObject(), payment, alreadyProcessed: false };
  },

  async handleStripeWebhook(rawBody: Buffer, signature: string | undefined) {
    if (!env.stripeWebhookSecret) {
      throw new AppError(503, 'Stripe webhook secret is not configured');
    }
    if (!signature) {
      throw new AppError(400, 'Missing Stripe signature header');
    }
    const stripe = getStripe();
    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(rawBody, signature, env.stripeWebhookSecret);
    } catch {
      throw new AppError(400, 'Invalid Stripe webhook signature');
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      try {
        await this.verifyAndFinalizeStripeSession(session.id, session.metadata?.orderId);
      } catch (error) {
        // 409 is a terminal business outcome (order already finalized by a concurrent
        // callback/webhook, or listing sold concurrently and this payment was
        // auto-refunded). Acknowledge it so Stripe stops retrying the event.
        if (error instanceof AppError && error.statusCode === 409) {
          return { received: true, type: event.type, ignored: true };
        }
        throw error;
      }
    }

    return { received: true, type: event.type };
  },

  async getBuyerPaymentHistory(userId: string) {
    const orders = await OrderModel.find({ buyerId: new Types.ObjectId(userId) })
      .select('_id')
      .lean();
    const orderIds = orders.map((o) => o._id);
    if (orderIds.length === 0) return [];

    return PaymentModel.find({ orderId: { $in: orderIds } })
      .populate({
        path: 'orderId',
        select: 'listingSnapshot amount status paymentStatus sellerId createdAt',
        populate: { path: 'sellerId', select: 'name businessName email' },
      })
      .sort({ createdAt: -1 })
      .lean();
  },

  async getSellerPaymentHistory(sellerId: string) {
    const orders = await OrderModel.find({ sellerId: new Types.ObjectId(sellerId) })
      .select('_id')
      .lean();
    const orderIds = orders.map((o) => o._id);
    if (orderIds.length === 0) return [];

    return PaymentModel.find({ orderId: { $in: orderIds } })
      .populate({
        path: 'orderId',
        select: 'listingSnapshot amount status paymentStatus buyerId createdAt',
        populate: { path: 'buyerId', select: 'name email' },
      })
      .sort({ createdAt: -1 })
      .lean();
  },

  async adminListTransactions(query: { status?: string; search?: string }) {
    const match: Record<string, unknown> = {};
    if (query.status && ['pending', 'paid', 'failed', 'refunded'].includes(query.status)) {
      match.status = query.status;
    }
    if (query.search?.trim()) {
      const regex = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      match.transactionId = regex;
    }

    const [transactions, revenueSummary] = await Promise.all([
      PaymentModel.find(match)
        .populate({
          path: 'orderId',
          select: 'listingSnapshot buyerId sellerId status paymentStatus amount createdAt',
          populate: [
            { path: 'buyerId', select: 'name email' },
            { path: 'sellerId', select: 'name businessName email' },
          ],
        })
        .sort({ createdAt: -1 })
        .lean(),
      PaymentModel.aggregate([
        {
          $group: {
            _id: '$status',
            totalAmount: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const summary = {
      paidVolume: 0,
      paidCount: 0,
      refundedVolume: 0,
      refundedCount: 0,
      failedCount: 0,
    };
    for (const row of revenueSummary) {
      if (row._id === 'paid') {
        summary.paidVolume = row.totalAmount;
        summary.paidCount = row.count;
      } else if (row._id === 'refunded') {
        summary.refundedVolume = row.totalAmount;
        summary.refundedCount = row.count;
      } else if (row._id === 'failed') {
        summary.failedCount = row.count;
      }
    }

    return { transactions, summary };
  },
};
