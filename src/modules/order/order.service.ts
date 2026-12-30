import { Types } from 'mongoose';
import { getStripe } from '../../config/stripe.js';
import { AppError } from '../../utils/AppError.js';
import { ListingModel } from '../listing/listing.model.js';
import { NotificationService } from '../notification/notification.service.js';
import { PaymentModel } from '../payment/payment.model.js';
import { PaymentService } from '../payment/payment.service.js';
import { ReviewModel } from '../review/review.model.js';
import { UserModel } from '../user/user.model.js';
import { OrderModel } from './order.model.js';

export const OrderService = {
  async createCheckoutOrder(
    buyerId: string,
    buyerEmail: string,
    payload: { listingId: string; shippingAddress: string }
  ) {
    if (!Types.ObjectId.isValid(payload.listingId)) {
      throw new AppError(400, 'Invalid listing ID');
    }

    const listing = await ListingModel.findOne({
      _id: new Types.ObjectId(payload.listingId),
      isDeleted: false,
    }).lean();

    if (!listing) {
      throw new AppError(404, 'Listing not found or has been removed');
    }

    if (!['approved', 'active'].includes(listing.status)) {
      throw new AppError(
        400,
        listing.status === 'sold'
          ? 'This item has already been sold'
          : 'This listing is not approved for purchase'
      );
    }

    if (String(listing.sellerId) === buyerId) {
      throw new AppError(400, 'You cannot purchase your own listing');
    }

    const existingPaidOrder = await OrderModel.exists({
      listingId: listing._id,
      paymentStatus: 'paid',
    });
    if (existingPaidOrder) {
      throw new AppError(409, 'This listing has already been purchased');
    }

    // Price is strictly taken from the database — never from client payload
    const order = await OrderModel.create({
      buyerId: new Types.ObjectId(buyerId),
      sellerId: listing.sellerId,
      listingId: listing._id,
      listingSnapshot: {
        title: listing.title,
        image: listing.images[0] || '',
        price: listing.price,
        condition: listing.condition,
        location: listing.location,
      },
      amount: listing.price,
      status: 'pending',
      paymentStatus: 'unpaid',
      shippingAddress: payload.shippingAddress,
    });

    let stripeSession;
    try {
      stripeSession = await PaymentService.createCheckoutSessionForOrder(
        order,
        buyerEmail
      );
    } catch (error) {
      // The order exists only to anchor the Stripe Checkout session. If the session
      // cannot be created (e.g. amount below Stripe's minimum, or Stripe unavailable),
      // remove the just-created unpaid order so it does not linger as an orphan in the
      // buyer's / seller's order lists with no way to pay it.
      await OrderModel.deleteOne({
        _id: order._id,
        status: 'pending',
        paymentStatus: 'unpaid',
      }).catch(() => {});
      throw error;
    }

    return {
      order: order.toObject(),
      checkoutUrl: stripeSession.checkoutUrl,
      sessionId: stripeSession.sessionId,
    };
  },

  async retryPaymentForOrder(buyerId: string, buyerEmail: string, orderId: string) {
    if (!Types.ObjectId.isValid(orderId)) {
      throw new AppError(400, 'Invalid order ID');
    }
    const order = await OrderModel.findById(orderId);
    if (!order) throw new AppError(404, 'Order not found');
    if (String(order.buyerId) !== buyerId) {
      throw new AppError(403, 'You can only pay for your own orders');
    }
    if (order.status !== 'pending' || order.paymentStatus === 'paid') {
      throw new AppError(
        400,
        'Payment can only be initiated for pending unpaid orders'
      );
    }

    const stripeSession = await PaymentService.createCheckoutSessionForOrder(
      order,
      buyerEmail
    );

    return {
      order: order.toObject(),
      checkoutUrl: stripeSession.checkoutUrl,
      sessionId: stripeSession.sessionId,
    };
  },

  async getMyPurchases(buyerId: string) {
    const orders = await OrderModel.find({ buyerId: new Types.ObjectId(buyerId) })
      .populate('sellerId', 'name businessName email phone profileImage')
      .populate('listingId', 'title images price status condition location')
      .sort({ createdAt: -1 })
      .lean();

    const orderIds = orders.map((o) => o._id);
    const [reviews, payments] = await Promise.all([
      ReviewModel.find({ orderId: { $in: orderIds } }).select('orderId rating').lean(),
      PaymentModel.find({ orderId: { $in: orderIds } })
        .select('orderId transactionId status method createdAt')
        .lean(),
    ]);

    const reviewMap = new Map(reviews.map((r) => [String(r.orderId), r]));
    const paymentMap = new Map(payments.map((p) => [String(p.orderId), p]));

    return orders.map((o) => ({
      ...o,
      hasReview: reviewMap.has(String(o._id)),
      review: reviewMap.get(String(o._id)) || null,
      payment: paymentMap.get(String(o._id)) || null,
    }));
  },

  async getMySales(sellerId: string) {
    const orders = await OrderModel.find({ sellerId: new Types.ObjectId(sellerId) })
      .populate('buyerId', 'name email phone address profileImage')
      .populate('listingId', 'title images price status condition location')
      .sort({ createdAt: -1 })
      .lean();

    const orderIds = orders.map((o) => o._id);
    const payments = await PaymentModel.find({ orderId: { $in: orderIds } })
      .select('orderId transactionId status method createdAt')
      .lean();
    const paymentMap = new Map(payments.map((p) => [String(p.orderId), p]));

    return orders.map((o) => ({
      ...o,
      payment: paymentMap.get(String(o._id)) || null,
    }));
  },

  async getOrderDetails(orderId: string, requester: { id: string; role: string }) {
    if (!Types.ObjectId.isValid(orderId)) {
      throw new AppError(400, 'Invalid order ID');
    }

    const order = await OrderModel.findById(orderId)
      .populate('buyerId', 'name email phone address profileImage')
      .populate('sellerId', 'name businessName email phone address profileImage')
      .populate('listingId', 'title description images price condition location status')
      .lean();

    if (!order) {
      throw new AppError(404, 'Order not found');
    }

    const buyerObj = order.buyerId as unknown as { _id: Types.ObjectId };
    const sellerObj = order.sellerId as unknown as { _id: Types.ObjectId };
    const buyerIdStr = String(buyerObj?._id || order.buyerId);
    const sellerIdStr = String(sellerObj?._id || order.sellerId);

    if (
      requester.role !== 'admin' &&
      requester.id !== buyerIdStr &&
      requester.id !== sellerIdStr
    ) {
      throw new AppError(403, 'You do not have permission to view this order');
    }

    const [payment, review] = await Promise.all([
      PaymentModel.findOne({ orderId: order._id }).sort({ createdAt: -1 }).lean(),
      ReviewModel.findOne({ orderId: order._id }).lean(),
    ]);

    return { ...order, payment, review };
  },

  async sellerMarkShipped(sellerId: string, orderId: string) {
    if (!Types.ObjectId.isValid(orderId)) {
      throw new AppError(400, 'Invalid order ID');
    }
    const order = await OrderModel.findById(orderId);
    if (!order) throw new AppError(404, 'Order not found');
    if (String(order.sellerId) !== sellerId) {
      throw new AppError(403, 'You can only update your own sales orders');
    }
    if (order.paymentStatus !== 'paid' || order.status !== 'confirmed') {
      throw new AppError(400, 'Only confirmed paid orders can be marked as shipped');
    }

    order.status = 'shipped';
    order.shippedAt = new Date();
    await order.save();

    await NotificationService.create({
      userId: order.buyerId,
      type: 'order_status_updated',
      title: 'Order Shipped!',
      message: `Your order for "${order.listingSnapshot.title}" has been shipped by the seller.`,
      link: `/dashboard/user/orders/${order._id}`,
    });

    return order.toObject();
  },

  async sellerMarkDelivered(sellerId: string, orderId: string) {
    if (!Types.ObjectId.isValid(orderId)) {
      throw new AppError(400, 'Invalid order ID');
    }
    const order = await OrderModel.findById(orderId);
    if (!order) throw new AppError(404, 'Order not found');
    if (String(order.sellerId) !== sellerId) {
      throw new AppError(403, 'You can only update your own sales orders');
    }
    if (order.paymentStatus !== 'paid' || order.status !== 'shipped') {
      throw new AppError(400, 'Only shipped orders can be marked as delivered');
    }

    order.status = 'delivered';
    order.deliveredAt = new Date();
    await order.save();

    await NotificationService.create({
      userId: order.buyerId,
      type: 'order_status_updated',
      title: 'Order Marked as Delivered',
      message: `Your order for "${order.listingSnapshot.title}" is delivered. You can now leave a review!`,
      link: `/dashboard/user/orders/${order._id}`,
    });

    return order.toObject();
  },

  async buyerMarkDelivered(buyerId: string, orderId: string) {
    if (!Types.ObjectId.isValid(orderId)) {
      throw new AppError(400, 'Invalid order ID');
    }
    const order = await OrderModel.findById(orderId);
    if (!order) throw new AppError(404, 'Order not found');
    if (String(order.buyerId) !== buyerId) {
      throw new AppError(403, 'You can only confirm delivery for your own orders');
    }
    if (order.paymentStatus !== 'paid' || order.status !== 'shipped') {
      throw new AppError(400, 'Order must be shipped before you can mark it as delivered');
    }

    order.status = 'delivered';
    order.deliveredAt = new Date();
    await order.save();

    await NotificationService.create({
      userId: order.sellerId,
      type: 'order_status_updated',
      title: 'Buyer Confirmed Delivery',
      message: `The buyer confirmed receiving "${order.listingSnapshot.title}".`,
      link: `/dashboard/seller/sales`,
    });

    return order.toObject();
  },

  async buyerCancelPendingOrder(buyerId: string, orderId: string) {
    if (!Types.ObjectId.isValid(orderId)) {
      throw new AppError(400, 'Invalid order ID');
    }
    const order = await OrderModel.findById(orderId);
    if (!order) throw new AppError(404, 'Order not found');
    if (String(order.buyerId) !== buyerId) {
      throw new AppError(403, 'You can only cancel your own orders');
    }
    if (order.status !== 'pending' || order.paymentStatus === 'paid') {
      throw new AppError(400, 'Only unpaid pending orders can be cancelled');
    }

    order.status = 'cancelled';
    await order.save();
    return order.toObject();
  },

  // --- Admin Orders & Stripe Refunds ---
  async adminListOrders(query: {
    search?: string;
    status?: string;
    paymentStatus?: string;
    startDate?: string;
    endDate?: string;
  }) {
    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = query.status;
    if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;

    if (query.startDate || query.endDate) {
      const dateFilter: Record<string, Date> = {};
      if (query.startDate) {
        const d = new Date(query.startDate);
        if (!Number.isNaN(d.getTime())) dateFilter.$gte = d;
      }
      if (query.endDate) {
        const d = new Date(query.endDate);
        if (!Number.isNaN(d.getTime())) {
          d.setHours(23, 59, 59, 999);
          dateFilter.$lte = d;
        }
      }
      if (Object.keys(dateFilter).length > 0) {
        filter.createdAt = dateFilter;
      }
    }

    if (query.search?.trim()) {
      const q = query.search.trim();
      const orClauses: Record<string, unknown>[] = [];
      if (Types.ObjectId.isValid(q)) {
        orClauses.push({ _id: new Types.ObjectId(q) });
      }
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const matchingUsers = await UserModel.find({
        $or: [{ name: regex }, { email: regex }],
      })
        .select('_id')
        .lean();
      const userIds = matchingUsers.map((u) => u._id);
      if (userIds.length > 0) {
        orClauses.push({ buyerId: { $in: userIds } }, { sellerId: { $in: userIds } });
      }
      orClauses.push({ 'listingSnapshot.title': regex });
      filter.$or = orClauses;
    }

    return OrderModel.find(filter)
      .populate('buyerId', 'name email profileImage')
      .populate('sellerId', 'name businessName email')
      .populate('listingId', 'title price status')
      .sort({ createdAt: -1 })
      .lean();
  },

  async adminRefundOrder(
    orderId: string,
    payload: { reason?: string; restoreListing?: boolean }
  ) {
    if (!Types.ObjectId.isValid(orderId)) {
      throw new AppError(400, 'Invalid order ID');
    }

    const order = await OrderModel.findById(orderId);
    if (!order) throw new AppError(404, 'Order not found');
    if (order.paymentStatus !== 'paid') {
      throw new AppError(400, 'Only paid orders can be refunded');
    }
    if (order.status === 'refunded') {
      throw new AppError(409, 'This order has already been refunded');
    }

    const payment = await PaymentModel.findOne({ orderId: order._id, status: 'paid' });
    if (!payment) {
      throw new AppError(404, 'Paid payment record not found for this order');
    }

    // Issue real Stripe refund if transactionId is a live/test Stripe PaymentIntent
    let stripeRefundId: string | null = null;
    if (payment.transactionId.startsWith('pi_')) {
      const stripe = getStripe();
      const refund = await stripe.refunds.create({
        payment_intent: payment.transactionId,
        reason: 'requested_by_customer',
      });
      stripeRefundId = refund.id;
    }

    payment.status = 'refunded';
    payment.gatewayResponse = {
      ...(payment.gatewayResponse || {}),
      refundId: stripeRefundId,
      refundReason: payload.reason || 'Refunded by administrator',
      refundedAt: new Date().toISOString(),
    };
    await payment.save();

    order.status = 'refunded';
    order.paymentStatus = 'refunded';
    await order.save();

    if (payload.restoreListing) {
      await ListingModel.findOneAndUpdate(
        { _id: order.listingId, isDeleted: false },
        { $set: { status: 'approved' } }
      );
    }

    await Promise.all([
      NotificationService.create({
        userId: order.buyerId,
        type: 'refund_processed',
        title: 'Order Refunded',
        message: `Your order for "${order.listingSnapshot.title}" (৳${order.amount.toLocaleString()}) has been refunded.${payload.reason ? ` Note: ${payload.reason}` : ''}`,
        link: `/dashboard/user/orders/${order._id}`,
      }),
      NotificationService.create({
        userId: order.sellerId,
        type: 'refund_processed',
        title: 'Order Refunded by Admin',
        message: `Order for "${order.listingSnapshot.title}" was refunded by an administrator.`,
        link: `/dashboard/seller/sales`,
      }),
    ]);

    return { order: order.toObject(), payment: payment.toObject(), stripeRefundId };
  },
};
