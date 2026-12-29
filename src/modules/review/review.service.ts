import { Types } from 'mongoose';
import { AppError } from '../../utils/AppError.js';
import { OrderModel } from '../order/order.model.js';
import { ReviewModel } from './review.model.js';

export const ReviewService = {
  async createReview(
    reviewerId: string,
    payload: { orderId: string; rating: number; comment: string }
  ) {
    if (!Types.ObjectId.isValid(payload.orderId)) {
      throw new AppError(400, 'Invalid order ID');
    }

    const order = await OrderModel.findById(payload.orderId);
    if (!order) {
      throw new AppError(404, 'Order not found');
    }
    if (String(order.buyerId) !== reviewerId) {
      throw new AppError(403, 'You can only review your own orders');
    }
    if (order.status !== 'delivered') {
      throw new AppError(400, 'You can only leave a review after the order has been delivered');
    }

    const existing = await ReviewModel.findOne({ orderId: order._id }).lean();
    if (existing) {
      throw new AppError(409, 'You have already submitted a review for this order');
    }

    const review = await ReviewModel.create({
      orderId: order._id,
      reviewerId: new Types.ObjectId(reviewerId),
      sellerId: order.sellerId,
      listingId: order.listingId,
      rating: payload.rating,
      comment: payload.comment,
    });

    return review.toObject();
  },

  async getMyReviews(reviewerId: string) {
    return ReviewModel.find({ reviewerId: new Types.ObjectId(reviewerId) })
      .populate('sellerId', 'name businessName profileImage')
      .populate('listingId', 'title images price')
      .populate('orderId', 'listingSnapshot amount status deliveredAt')
      .sort({ createdAt: -1 })
      .lean();
  },

  async getSellerReviewsAndTrust(sellerId: string) {
    if (!Types.ObjectId.isValid(sellerId)) {
      throw new AppError(400, 'Invalid seller ID');
    }
    const sid = new Types.ObjectId(sellerId);
    const [reviews, agg] = await Promise.all([
      ReviewModel.find({ sellerId: sid })
        .populate('reviewerId', 'name profileImage')
        .populate('listingId', 'title images')
        .sort({ createdAt: -1 })
        .lean(),
      ReviewModel.aggregate([
        { $match: { sellerId: sid } },
        {
          $group: {
            _id: '$sellerId',
            avgRating: { $avg: '$rating' },
            reviewCount: { $sum: 1 },
          },
        },
      ]),
    ]);

    return {
      trustScore: agg[0]
        ? { avgRating: Number(agg[0].avgRating.toFixed(1)), reviewCount: agg[0].reviewCount }
        : { avgRating: 0, reviewCount: 0 },
      reviews,
    };
  },

  async getPublicTestimonials(limit = 6) {
    const safeLimit = Math.min(Math.max(limit, 1), 12);
    return ReviewModel.find({ rating: { $gte: 4 } })
      .populate('reviewerId', 'name profileImage address')
      .populate('sellerId', 'name businessName')
      .populate('listingId', 'title')
      .sort({ rating: -1, createdAt: -1 })
      .limit(safeLimit)
      .lean();
  },

  async adminListReviews() {
    return ReviewModel.find({})
      .populate('reviewerId', 'name email profileImage')
      .populate('sellerId', 'name businessName email')
      .populate('listingId', 'title')
      .populate('orderId', 'listingSnapshot amount')
      .sort({ createdAt: -1 })
      .lean();
  },

  async adminDeleteReview(reviewId: string) {
    if (!Types.ObjectId.isValid(reviewId)) {
      throw new AppError(400, 'Invalid review ID');
    }
    const deleted = await ReviewModel.findByIdAndDelete(reviewId).lean();
    if (!deleted) {
      throw new AppError(404, 'Review not found');
    }
    return { deleted: true, id: reviewId };
  },
};
