import { Types } from 'mongoose';
import { ListingModel } from '../listing/listing.model.js';
import { OrderModel } from '../order/order.model.js';
import { ReviewModel } from '../review/review.model.js';
import { SellerApplicationModel } from '../sellerApplication/sellerApplication.model.js';
import { UserModel } from '../user/user.model.js';

export const AnalyticsService = {
  /**
   * User (Buyer) Dashboard Overview — 100% MongoDB Aggregation Pipelines
   */
  async getUserOverview(userId: string) {
    const uid = new Types.ObjectId(userId);

    const [orderAgg, statusDist, monthlySpend, userDoc, recentOrders, recentReviews] =
      await Promise.all([
        OrderModel.aggregate([
          { $match: { buyerId: uid } },
          {
            $group: {
              _id: null,
              totalOrders: { $sum: 1 },
              totalSpent: {
                $sum: {
                  $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$amount', 0],
                },
              },
              deliveredOrders: {
                $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0] },
              },
            },
          },
          {
            $project: {
              _id: 0,
              totalOrders: 1,
              totalSpent: 1,
              deliveredOrders: 1,
            },
          },
        ]),
        OrderModel.aggregate([
          { $match: { buyerId: uid } },
          { $group: { _id: '$status', count: { $sum: 1 } } },
          { $project: { _id: 0, status: '$_id', count: 1 } },
          { $sort: { count: -1 } },
        ]),
        OrderModel.aggregate([
          { $match: { buyerId: uid, paymentStatus: 'paid' } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
              spent: { $sum: '$amount' },
              orders: { $sum: 1 },
            },
          },
          { $project: { _id: 0, month: '$_id', spent: 1, orders: 1 } },
          { $sort: { month: 1 } },
        ]),
        UserModel.aggregate([
          { $match: { _id: uid } },
          { $project: { _id: 0, wishlistCount: { $size: { $ifNull: ['$wishlist', []] } } } },
        ]),
        OrderModel.find({ buyerId: uid })
          .populate('sellerId', 'name businessName')
          .sort({ createdAt: -1 })
          .limit(5)
          .lean(),
        ReviewModel.find({ reviewerId: uid })
          .populate('sellerId', 'name businessName')
          .populate('listingId', 'title')
          .sort({ createdAt: -1 })
          .limit(5)
          .lean(),
      ]);

    const totals = orderAgg[0] || { totalOrders: 0, totalSpent: 0, deliveredOrders: 0 };
    const wishlistCount = userDoc[0]?.wishlistCount || 0;

    return {
      summary: {
        totalOrders: totals.totalOrders,
        totalSpent: totals.totalSpent,
        deliveredOrders: totals.deliveredOrders,
        wishlistCount,
      },
      orderStatusDistribution: statusDist,
      monthlySpendingTrends: monthlySpend,
      recentOrders,
      recentReviews,
    };
  },

  /**
   * Seller Dashboard Overview — 100% MongoDB Aggregation Pipelines
   */
  async getSellerOverview(sellerId: string) {
    const sid = new Types.ObjectId(sellerId);

    const [
      listingDistAgg,
      salesTotalsAgg,
      monthlyTrends,
      categoryPerformance,
      trustAgg,
      recentOrders,
    ] = await Promise.all([
      ListingModel.aggregate([
        { $match: { sellerId: sid, isDeleted: false } },
        { $group: { _id: '$status', count: { $sum: 1 }, views: { $sum: '$views' } } },
        { $project: { _id: 0, status: '$_id', count: 1, views: 1 } },
      ]),
      OrderModel.aggregate([
        { $match: { sellerId: sid } },
        {
          $group: {
            _id: null,
            totalOrdersReceived: { $sum: 1 },
            totalSalesRevenue: {
              $sum: {
                $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$amount', 0],
              },
            },
            pendingShipments: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$paymentStatus', 'paid'] },
                      { $eq: ['$status', 'confirmed'] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
        {
          $project: {
            _id: 0,
            totalOrdersReceived: 1,
            totalSalesRevenue: 1,
            pendingShipments: 1,
          },
        },
      ]),
      OrderModel.aggregate([
        { $match: { sellerId: sid, paymentStatus: 'paid' } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            revenue: { $sum: '$amount' },
            orders: { $sum: 1 },
          },
        },
        { $project: { _id: 0, month: '$_id', revenue: 1, orders: 1 } },
        { $sort: { month: 1 } },
      ]),
      ListingModel.aggregate([
        { $match: { sellerId: sid, isDeleted: false } },
        {
          $lookup: {
            from: 'categories',
            localField: 'categoryId',
            foreignField: '_id',
            as: 'category',
          },
        },
        { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: '$category.name',
            count: { $sum: 1 },
            views: { $sum: '$views' },
          },
        },
        {
          $project: {
            _id: 0,
            category: { $ifNull: ['$_id', 'Uncategorized'] },
            count: 1,
            views: 1,
          },
        },
        { $sort: { count: -1 } },
      ]),
      ReviewModel.aggregate([
        { $match: { sellerId: sid } },
        {
          $group: {
            _id: null,
            avgRating: { $avg: '$rating' },
            reviewCount: { $sum: 1 },
          },
        },
        { $project: { _id: 0, avgRating: 1, reviewCount: 1 } },
      ]),
      OrderModel.find({ sellerId: sid })
        .populate('buyerId', 'name email profileImage')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
    ]);

    const listingCounts = { active: 0, pending: 0, sold: 0, rejected: 0, total: 0, totalViews: 0 };
    for (const row of listingDistAgg) {
      listingCounts.total += row.count;
      listingCounts.totalViews += row.views || 0;
      if (row.status === 'approved' || row.status === 'active') {
        listingCounts.active += row.count;
      } else if (row.status === 'pending') {
        listingCounts.pending += row.count;
      } else if (row.status === 'sold') {
        listingCounts.sold += row.count;
      } else if (row.status === 'rejected') {
        listingCounts.rejected += row.count;
      }
    }

    const salesTotals = salesTotalsAgg[0] || {
      totalOrdersReceived: 0,
      totalSalesRevenue: 0,
      pendingShipments: 0,
    };

    const trust = trustAgg[0]
      ? { avgRating: Number(trustAgg[0].avgRating.toFixed(1)), reviewCount: trustAgg[0].reviewCount }
      : { avgRating: 0, reviewCount: 0 };

    return {
      summary: {
        listings: listingCounts,
        totalOrdersReceived: salesTotals.totalOrdersReceived,
        totalSalesRevenue: salesTotals.totalSalesRevenue,
        pendingShipments: salesTotals.pendingShipments,
        trustScore: trust,
      },
      listingStatusDistribution: [
        { status: 'active', count: listingCounts.active },
        { status: 'pending', count: listingCounts.pending },
        { status: 'sold', count: listingCounts.sold },
        { status: 'rejected', count: listingCounts.rejected },
      ],
      monthlyRevenueTrends: monthlyTrends,
      categoryPerformance,
      recentOrders,
    };
  },

  /**
   * Admin Platform Analytics — Challenge 4 MongoDB Aggregation Pipelines
   */
  async getAdminOverview() {
    const [
      userRoleStats,
      listingStatusAgg,
      orderTotalsAgg,
      monthlyListingTrends,
      monthlyOrderAndRevenueTrends,
      popularCategories,
      sellerPerformance,
      pendingAppsCount,
      applicationApprovalTrends,
    ] = await Promise.all([
      UserModel.aggregate([
        {
          $group: {
            _id: { role: '$role', sellerStatus: '$sellerStatus' },
            count: { $sum: 1 },
          },
        },
      ]),
      ListingModel.aggregate([
        { $match: { isDeleted: false } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $project: { _id: 0, status: '$_id', count: 1 } },
      ]),
      OrderModel.aggregate([
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            paidOrders: {
              $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, 1, 0] },
            },
            totalRevenue: {
              $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$amount', 0] },
            },
          },
        },
        { $project: { _id: 0, totalOrders: 1, paidOrders: 1, totalRevenue: 1 } },
      ]),
      ListingModel.aggregate([
        { $match: { isDeleted: false } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            listings: { $sum: 1 },
          },
        },
        { $project: { _id: 0, month: '$_id', listings: 1 } },
        { $sort: { month: 1 } },
      ]),
      OrderModel.aggregate([
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            orders: { $sum: 1 },
            revenue: {
              $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$amount', 0] },
            },
          },
        },
        { $project: { _id: 0, month: '$_id', orders: 1, revenue: 1 } },
        { $sort: { month: 1 } },
      ]),
      ListingModel.aggregate([
        { $match: { isDeleted: false } },
        {
          $lookup: {
            from: 'categories',
            localField: 'categoryId',
            foreignField: '_id',
            as: 'category',
          },
        },
        { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: '$categoryId',
            name: { $first: { $ifNull: ['$category.name', 'Uncategorized'] } },
            listingCount: { $sum: 1 },
          },
        },
        { $project: { _id: 0, categoryId: '$_id', name: 1, listingCount: 1 } },
        { $sort: { listingCount: -1 } },
        { $limit: 10 },
      ]),
      // Per-seller listings, orders, and revenue
      UserModel.aggregate([
        { $match: { role: 'seller', sellerStatus: 'approved' } },
        {
          $lookup: {
            from: 'listings',
            let: { sid: '$_id' },
            pipeline: [
              { $match: { $expr: { $eq: ['$sellerId', '$$sid'] }, isDeleted: false } },
              { $count: 'count' },
            ],
            as: 'listingAgg',
          },
        },
        {
          $lookup: {
            from: 'orders',
            let: { sid: '$_id' },
            pipeline: [
              { $match: { $expr: { $eq: ['$sellerId', '$$sid'] } } },
              {
                $group: {
                  _id: null,
                  orders: { $sum: 1 },
                  revenue: {
                    $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$amount', 0] },
                  },
                },
              },
            ],
            as: 'orderAgg',
          },
        },
        {
          $project: {
            _id: 0,
            sellerId: '$_id',
            name: 1,
            businessName: 1,
            email: 1,
            totalListings: { $ifNull: [{ $arrayElemAt: ['$listingAgg.count', 0] }, 0] },
            totalOrders: { $ifNull: [{ $arrayElemAt: ['$orderAgg.orders', 0] }, 0] },
            totalRevenue: { $ifNull: [{ $arrayElemAt: ['$orderAgg.revenue', 0] }, 0] },
          },
        },
        { $sort: { totalRevenue: -1, totalListings: -1 } },
        { $limit: 10 },
      ]),
      SellerApplicationModel.countDocuments({ status: 'pending' }),
      SellerApplicationModel.aggregate([
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
            approved: { $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] } },
            rejected: { $sum: { $cond: [{ $eq: ['$status', 'rejected'] }, 1, 0] } },
            total: { $sum: 1 },
          },
        },
        {
          $project: {
            _id: 0,
            month: '$_id',
            pending: 1,
            approved: 1,
            rejected: 1,
            total: 1,
          },
        },
        { $sort: { month: 1 } },
      ]),
    ]);

    let totalUsers = 0;
    const sellers = { pending: 0, approved: 0, rejected: 0, total: 0 };
    for (const row of userRoleStats) {
      if (row._id.role === 'user') totalUsers += row.count;
      if (row._id.role === 'seller') {
        sellers.total += row.count;
        if (row._id.sellerStatus === 'pending') sellers.pending += row.count;
        else if (row._id.sellerStatus === 'approved') sellers.approved += row.count;
        else if (row._id.sellerStatus === 'rejected') sellers.rejected += row.count;
      }
    }

    const listings = { active: 0, pending: 0, sold: 0, rejected: 0, total: 0 };
    for (const row of listingStatusAgg) {
      listings.total += row.count;
      if (row.status === 'approved' || row.status === 'active') listings.active += row.count;
      else if (row.status === 'pending') listings.pending += row.count;
      else if (row.status === 'sold') listings.sold += row.count;
      else if (row.status === 'rejected') listings.rejected += row.count;
    }

    const ordersSummary = orderTotalsAgg[0] || {
      totalOrders: 0,
      paidOrders: 0,
      totalRevenue: 0,
    };

    // Merge monthly listing & order trends by month key
    const monthKeys = Array.from(
      new Set([
        ...monthlyListingTrends.map((m) => m.month),
        ...monthlyOrderAndRevenueTrends.map((m) => m.month),
      ])
    ).sort();
    const listMap = new Map(monthlyListingTrends.map((m) => [m.month, m.listings]));
    const ordMap = new Map(monthlyOrderAndRevenueTrends.map((m) => [m.month, m]));
    const monthlyTrends = monthKeys.map((month) => ({
      month,
      listings: listMap.get(month) || 0,
      orders: ordMap.get(month)?.orders || 0,
      revenue: ordMap.get(month)?.revenue || 0,
    }));

    return {
      summary: {
        totalUsers,
        sellers,
        listings,
        totalOrders: ordersSummary.totalOrders,
        paidOrders: ordersSummary.paidOrders,
        totalRevenue: ordersSummary.totalRevenue,
        pendingSellerApplications: pendingAppsCount,
      },
      listingStatusDistribution: [
        { status: 'active', count: listings.active },
        { status: 'pending', count: listings.pending },
        { status: 'sold', count: listings.sold },
        { status: 'rejected', count: listings.rejected },
      ],
      monthlyTrends,
      popularCategories,
      sellerPerformance,
      applicationApprovalTrends,
    };
  },
};
