import { Types } from 'mongoose';
import { AppError } from '../../utils/AppError.js';
import { CategoryModel } from '../category/category.model.js';
import { OrderModel } from '../order/order.model.js';
import { ReviewModel } from '../review/review.model.js';
import { NotificationService } from '../notification/notification.service.js';
import { ListingModel, type ListingCondition } from './listing.model.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildSort(sort?: string): Record<string, 1 | -1> {
  switch (sort) {
    case 'price_asc':
      return { price: 1, createdAt: -1 };
    case 'price_desc':
      return { price: -1, createdAt: -1 };
    case 'views':
    case 'popular':
      return { views: -1, createdAt: -1 };
    case 'oldest':
      return { createdAt: 1 };
    case 'newest':
    default:
      return { createdAt: -1 };
  }
}

export const ListingService = {
  async searchPublicListings(query: {
    search?: string;
    category?: string;
    minPrice?: number;
    maxPrice?: number;
    condition?: ListingCondition;
    location?: string;
    featured?: string;
    sort?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 12));
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = {
      isDeleted: false,
      status: { $in: ['approved', 'active'] },
    };

    if (query.search?.trim()) {
      const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
      filter.$or = [{ title: regex }, { description: regex }, { location: regex }];
    }

    if (query.category?.trim()) {
      if (Types.ObjectId.isValid(query.category.trim())) {
        filter.categoryId = new Types.ObjectId(query.category.trim());
      } else {
        const cat = await CategoryModel.findOne({
          name: new RegExp(`^${escapeRegex(query.category.trim())}$`, 'i'),
        }).lean();
        if (cat) {
          filter.categoryId = cat._id;
        } else {
          return {
            items: [],
            meta: { total: 0, page, limit, totalPages: 0 },
          };
        }
      }
    }

    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      const priceFilter: Record<string, number> = {};
      if (query.minPrice !== undefined && !Number.isNaN(query.minPrice)) {
        priceFilter.$gte = Number(query.minPrice);
      }
      if (query.maxPrice !== undefined && !Number.isNaN(query.maxPrice)) {
        priceFilter.$lte = Number(query.maxPrice);
      }
      if (Object.keys(priceFilter).length > 0) {
        filter.price = priceFilter;
      }
    }

    if (query.condition) {
      filter.condition = query.condition;
    }

    if (query.location?.trim()) {
      filter.location = new RegExp(escapeRegex(query.location.trim()), 'i');
    }

    if (query.featured === 'true') {
      filter.isFeatured = true;
    }

    const sortSpec = buildSort(query.sort);

    const [items, total] = await Promise.all([
      ListingModel.find(filter)
        .populate('categoryId', 'name image')
        .populate('sellerId', 'name businessName profileImage sellerStatus')
        .sort(sortSpec)
        .skip(skip)
        .limit(limit)
        .lean(),
      ListingModel.countDocuments(filter),
    ]);

    // Enrich seller trust scores via aggregation
    const sellerIds = Array.from(
      new Set(
        items
          .map((item) => {
            const s = item.sellerId as unknown as { _id?: Types.ObjectId } | Types.ObjectId;
            return s && typeof s === 'object' && '_id' in s ? String(s._id) : String(s);
          })
          .filter((id) => Types.ObjectId.isValid(id))
      )
    ).map((id) => new Types.ObjectId(id));

    const ratings =
      sellerIds.length > 0
        ? await ReviewModel.aggregate([
            { $match: { sellerId: { $in: sellerIds } } },
            {
              $group: {
                _id: '$sellerId',
                avgRating: { $avg: '$rating' },
                reviewCount: { $sum: 1 },
              },
            },
          ])
        : [];

    const ratingMap = new Map(
      ratings.map((r) => [
        String(r._id),
        {
          avgRating: Number((r.avgRating || 0).toFixed(1)),
          reviewCount: r.reviewCount || 0,
        },
      ])
    );

    const enriched = items.map((item) => {
      const s = item.sellerId as unknown as { _id?: Types.ObjectId } | Types.ObjectId;
      const sid = s && typeof s === 'object' && '_id' in s ? String(s._id) : String(s);
      return {
        ...item,
        sellerTrust: ratingMap.get(sid) || { avgRating: 0, reviewCount: 0 },
      };
    });

    return {
      items: enriched,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  async getLocations() {
    const locations = await ListingModel.distinct('location', {
      isDeleted: false,
      status: { $in: ['approved', 'active'] },
    });
    return (locations as string[]).filter(Boolean).sort();
  },

  async getListingDetails(
    id: string,
    requester?: { id: string; role: string }
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'Invalid listing ID');
    }

    const listing = await ListingModel.findOne({
      _id: new Types.ObjectId(id),
      isDeleted: false,
    })
      .populate('categoryId', 'name description image')
      .populate('sellerId', 'name businessName businessDescription profileImage phone address sellerStatus createdAt')
      .lean();

    if (!listing) {
      throw new AppError(404, 'Listing not found');
    }

    const sellerObj = listing.sellerId as unknown as { _id: Types.ObjectId };
    const sellerIdStr = String(sellerObj?._id || listing.sellerId);
    const isPublic = ['approved', 'active', 'sold'].includes(listing.status);
    const isOwnerOrAdmin =
      requester && (requester.role === 'admin' || requester.id === sellerIdStr);

    if (!isPublic && !isOwnerOrAdmin) {
      throw new AppError(404, 'Listing not found');
    }

    // Increment view counter for public browsing (skip owner/admin preview inflation)
    if (isPublic && (!requester || requester.id !== sellerIdStr)) {
      await ListingModel.updateOne({ _id: listing._id }, { $inc: { views: 1 } });
      listing.views = (listing.views || 0) + 1;
    }

    const [trustAgg, recentSellerReviews] = await Promise.all([
      ReviewModel.aggregate([
        { $match: { sellerId: new Types.ObjectId(sellerIdStr) } },
        {
          $group: {
            _id: '$sellerId',
            avgRating: { $avg: '$rating' },
            reviewCount: { $sum: 1 },
          },
        },
      ]),
      ReviewModel.find({ sellerId: new Types.ObjectId(sellerIdStr) })
        .populate('reviewerId', 'name profileImage')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    const sellerTrust = trustAgg[0]
      ? {
          avgRating: Number(trustAgg[0].avgRating.toFixed(1)),
          reviewCount: trustAgg[0].reviewCount,
        }
      : { avgRating: 0, reviewCount: 0 };

    return { ...listing, sellerTrust, recentSellerReviews };
  },

  // --- Seller Listing Management ---
  async getSellerListings(sellerId: string) {
    return ListingModel.find({
      sellerId: new Types.ObjectId(sellerId),
      isDeleted: false,
    })
      .populate('categoryId', 'name')
      .sort({ createdAt: -1 })
      .lean();
  },

  async createListing(
    sellerId: string,
    payload: {
      title: string;
      description: string;
      images: string[];
      price: number;
      categoryId: string;
      condition: ListingCondition;
      location: string;
    }
  ) {
    if (!Types.ObjectId.isValid(payload.categoryId)) {
      throw new AppError(400, 'Invalid category selected');
    }
    const category = await CategoryModel.findOne({
      _id: new Types.ObjectId(payload.categoryId),
      isActive: true,
    }).lean();
    if (!category) {
      throw new AppError(400, 'Selected category does not exist or is inactive');
    }

    const listing = await ListingModel.create({
      title: payload.title,
      description: payload.description,
      images: payload.images,
      price: payload.price,
      categoryId: category._id,
      condition: payload.condition,
      location: payload.location,
      sellerId: new Types.ObjectId(sellerId),
      status: 'pending', // Always requires admin approval
      isFeatured: false,
      views: 0,
      isDeleted: false,
    });

    return listing.toObject();
  },

  async updateSellerListing(
    sellerId: string,
    listingId: string,
    payload: Partial<{
      title: string;
      description: string;
      images: string[];
      price: number;
      categoryId: string;
      condition: ListingCondition;
      location: string;
    }>
  ) {
    if (!Types.ObjectId.isValid(listingId)) {
      throw new AppError(400, 'Invalid listing ID');
    }
    const listing = await ListingModel.findOne({
      _id: new Types.ObjectId(listingId),
      isDeleted: false,
    });
    if (!listing) throw new AppError(404, 'Listing not found');
    if (String(listing.sellerId) !== sellerId) {
      throw new AppError(403, 'You can only edit your own listings');
    }

    // Protect listings with confirmed/paid orders or sold status
    const hasConfirmedOrder = await OrderModel.exists({
      listingId: listing._id,
      status: { $in: ['confirmed', 'shipped', 'delivered'] },
    });

    if (listing.status === 'sold' || hasConfirmedOrder) {
      throw new AppError(
        400,
        'This listing has a confirmed order or is already sold and cannot be edited.'
      );
    }

    if (payload.categoryId) {
      if (!Types.ObjectId.isValid(payload.categoryId)) {
        throw new AppError(400, 'Invalid category ID');
      }
      const cat = await CategoryModel.findOne({
        _id: new Types.ObjectId(payload.categoryId),
        isActive: true,
      }).lean();
      if (!cat) {
        throw new AppError(400, 'Selected category does not exist or is inactive');
      }
      listing.categoryId = cat._id;
    }

    if (payload.title !== undefined) listing.title = payload.title;
    if (payload.description !== undefined) listing.description = payload.description;
    if (payload.images !== undefined) listing.images = payload.images;
    if (payload.price !== undefined) listing.price = payload.price;
    if (payload.condition !== undefined) listing.condition = payload.condition;
    if (payload.location !== undefined) listing.location = payload.location;

    // Re-submitted rejected listings return to pending moderation
    if (listing.status === 'rejected') {
      listing.status = 'pending';
    }

    await listing.save();
    return listing.toObject();
  },

  async softDeleteSellerListing(sellerId: string, listingId: string) {
    if (!Types.ObjectId.isValid(listingId)) {
      throw new AppError(400, 'Invalid listing ID');
    }
    const listing = await ListingModel.findOne({
      _id: new Types.ObjectId(listingId),
      isDeleted: false,
    });
    if (!listing) throw new AppError(404, 'Listing not found');
    if (String(listing.sellerId) !== sellerId) {
      throw new AppError(403, 'You can only delete your own listings');
    }

    const activeOrder = await OrderModel.exists({
      listingId: listing._id,
      status: { $in: ['confirmed', 'shipped'] },
    });
    if (activeOrder) {
      throw new AppError(
        400,
        'Cannot delete a listing with an active confirmed or shipped order'
      );
    }

    // Soft delete preserves order/payment/review history
    listing.isDeleted = true;
    await listing.save();
    return { deleted: true, id: listingId };
  },

  // --- Admin Listing Moderation ---
  async adminListListings(query: {
    search?: string;
    category?: string;
    status?: string;
    condition?: string;
    location?: string;
    sort?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 15));
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = { isDeleted: false };
    if (query.status) filter.status = query.status;
    if (query.condition) filter.condition = query.condition;
    if (query.category && Types.ObjectId.isValid(query.category)) {
      filter.categoryId = new Types.ObjectId(query.category);
    }
    if (query.location?.trim()) {
      filter.location = new RegExp(escapeRegex(query.location.trim()), 'i');
    }
    if (query.search?.trim()) {
      const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
      filter.$or = [{ title: regex }, { description: regex }, { location: regex }];
    }

    const [items, total] = await Promise.all([
      ListingModel.find(filter)
        .populate('categoryId', 'name')
        .populate('sellerId', 'name email businessName sellerStatus')
        .sort(buildSort(query.sort))
        .skip(skip)
        .limit(limit)
        .lean(),
      ListingModel.countDocuments(filter),
    ]);

    return {
      items,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  },

  async adminModerateListing(
    listingId: string,
    status: 'approved' | 'rejected',
    reason?: string
  ) {
    if (!Types.ObjectId.isValid(listingId)) {
      throw new AppError(400, 'Invalid listing ID');
    }
    const listing = await ListingModel.findOne({
      _id: new Types.ObjectId(listingId),
      isDeleted: false,
    });
    if (!listing) throw new AppError(404, 'Listing not found');
    if (listing.status === 'sold') {
      throw new AppError(400, 'Cannot change moderation status of a sold listing');
    }

    listing.status = status;
    if (status === 'rejected') {
      listing.isFeatured = false;
    }
    await listing.save();

    await NotificationService.create({
      userId: listing.sellerId,
      type: status === 'approved' ? 'listing_approved' : 'listing_rejected',
      title:
        status === 'approved' ? 'Listing Approved & Live!' : 'Listing Rejected',
      message:
        status === 'approved'
          ? `Your listing "${listing.title}" is now live on Bechedaw.com.`
          : `Your listing "${listing.title}" was rejected.${reason ? ` Reason: ${reason}` : ''}`,
      link: `/dashboard/seller/listings`,
    });

    return listing.toObject();
  },

  async adminToggleFeatured(listingId: string, isFeatured: boolean) {
    if (!Types.ObjectId.isValid(listingId)) {
      throw new AppError(400, 'Invalid listing ID');
    }
    const listing = await ListingModel.findOne({
      _id: new Types.ObjectId(listingId),
      isDeleted: false,
    });
    if (!listing) throw new AppError(404, 'Listing not found');
    if (isFeatured && !['approved', 'active'].includes(listing.status)) {
      throw new AppError(400, 'Only approved listings can be featured');
    }

    listing.isFeatured = isFeatured;
    await listing.save();
    return listing.toObject();
  },

  async adminRemoveListing(listingId: string, reason?: string) {
    if (!Types.ObjectId.isValid(listingId)) {
      throw new AppError(400, 'Invalid listing ID');
    }
    const listing = await ListingModel.findOne({
      _id: new Types.ObjectId(listingId),
      isDeleted: false,
    });
    if (!listing) throw new AppError(404, 'Listing not found');

    listing.isDeleted = true;
    listing.isFeatured = false;
    if (listing.status !== 'sold') {
      listing.status = 'rejected';
    }
    await listing.save();

    await NotificationService.create({
      userId: listing.sellerId,
      type: 'listing_rejected',
      title: 'Listing Removed by Admin',
      message: `Your listing "${listing.title}" was removed by moderation.${reason ? ` Reason: ${reason}` : ''}`,
      link: '/dashboard/seller/listings',
    });

    return { removed: true, id: listingId };
  },
};
