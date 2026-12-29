import { Types } from 'mongoose';
import { getAuth } from '../../config/auth.js';
import { AppError } from '../../utils/AppError.js';
import { UserModel } from './user.model.js';
import { ListingModel } from '../listing/listing.model.js';
import { OrderModel } from '../order/order.model.js';
import { SellerApplicationModel } from '../sellerApplication/sellerApplication.model.js';
import { NotificationService } from '../notification/notification.service.js';

export const UserService = {
  async registerAccount(payload: {
    name: string;
    email: string;
    password: string;
    profileImage?: string;
    accountType: 'buy' | 'sell';
    businessName?: string;
    businessDescription?: string;
  }) {
    const normalizedEmail = payload.email.trim().toLowerCase();
    const existing = await UserModel.findOne({ email: normalizedEmail }).lean();
    if (existing) {
      throw new AppError(409, 'An account with this email already exists');
    }

    const auth = getAuth();
    const signUpResponse = await auth.api.signUpEmail({
      body: {
        name: payload.name,
        email: normalizedEmail,
        password: payload.password,
        image: payload.profileImage || '',
      },
      asResponse: true,
    });

    const body = (await signUpResponse.json().catch(() => ({}))) as {
      user?: { id?: string; email?: string; name?: string };
      message?: string;
      code?: string;
    };

    if (!signUpResponse.ok || !body.user?.id) {
      throw new AppError(
        signUpResponse.status || 400,
        body.message || 'Registration failed'
      );
    }

    const userId = new Types.ObjectId(body.user.id);

    if (payload.accountType === 'sell') {
      const bName = payload.businessName?.trim() || `${payload.name}'s Store`;
      const bDesc =
        payload.businessDescription?.trim() ||
        'Community seller registered on Bechedaw.com (pending verification).';

      await UserModel.findByIdAndUpdate(userId, {
        $set: {
          role: 'seller',
          sellerStatus: 'pending',
          profileImage: payload.profileImage || '',
          businessName: bName,
          businessDescription: bDesc,
          isBanned: false,
          wishlist: [],
        },
      });

      await SellerApplicationModel.create({
        userId,
        businessName: bName,
        businessDescription: bDesc,
        nidOrDocument: '',
        status: 'pending',
      });
    } else {
      await UserModel.findByIdAndUpdate(userId, {
        $set: {
          role: 'user',
          sellerStatus: null,
          profileImage: payload.profileImage || '',
          isBanned: false,
          wishlist: [],
        },
      });
    }

    const freshUser = await UserModel.findById(userId).select('-password').lean();
    const setCookies =
      typeof signUpResponse.headers.getSetCookie === 'function'
        ? signUpResponse.headers.getSetCookie()
        : signUpResponse.headers.get('set-cookie')
          ? [signUpResponse.headers.get('set-cookie')!]
          : [];

    return { user: freshUser, setCookies };
  },

  async getMyProfile(userId: string) {
    const user = await UserModel.findById(userId).select('-password').lean();
    if (!user) {
      throw new AppError(404, 'User not found');
    }

    const latestApplication = await SellerApplicationModel.findOne({
      userId: new Types.ObjectId(userId),
    })
      .sort({ createdAt: -1 })
      .lean();

    return { ...user, latestApplication };
  },

  async updateMyProfile(
    userId: string,
    role: string,
    payload: {
      name?: string;
      profileImage?: string;
      phone?: string;
      address?: string;
      businessName?: string;
      businessDescription?: string;
    }
  ) {
    const safeUpdate: Record<string, unknown> = {};
    if (payload.name !== undefined) safeUpdate.name = payload.name;
    if (payload.profileImage !== undefined) safeUpdate.profileImage = payload.profileImage;
    if (payload.phone !== undefined) safeUpdate.phone = payload.phone;
    if (payload.address !== undefined) safeUpdate.address = payload.address;

    if (role === 'seller') {
      if (payload.businessName !== undefined) safeUpdate.businessName = payload.businessName;
      if (payload.businessDescription !== undefined) {
        safeUpdate.businessDescription = payload.businessDescription;
      }
    }

    const updated = await UserModel.findByIdAndUpdate(
      userId,
      { $set: safeUpdate },
      { new: true }
    )
      .select('-password')
      .lean();

    if (!updated) {
      throw new AppError(404, 'User not found');
    }
    return updated;
  },

  async getWishlist(userId: string) {
    const user = await UserModel.findById(userId).select('wishlist').lean();
    if (!user) throw new AppError(404, 'User not found');

    const ids = user.wishlist || [];
    if (ids.length === 0) return [];

    return ListingModel.find({
      _id: { $in: ids },
      isDeleted: false,
    })
      .populate('categoryId', 'name')
      .populate('sellerId', 'name businessName profileImage')
      .sort({ createdAt: -1 })
      .lean();
  },

  async toggleWishlist(userId: string, listingId: string) {
    if (!Types.ObjectId.isValid(listingId)) {
      throw new AppError(400, 'Invalid listing ID');
    }
    const listing = await ListingModel.findOne({
      _id: new Types.ObjectId(listingId),
      isDeleted: false,
      status: { $in: ['approved', 'active'] },
    }).lean();

    if (!listing) {
      throw new AppError(404, 'Approved listing not found');
    }

    const user = await UserModel.findById(userId).select('wishlist');
    if (!user) throw new AppError(404, 'User not found');

    const exists = user.wishlist.some((id: Types.ObjectId) => String(id) === listingId);
    if (exists) {
      await UserModel.findByIdAndUpdate(userId, {
        $pull: { wishlist: new Types.ObjectId(listingId) },
      });
      return { saved: false, listingId };
    } else {
      await UserModel.findByIdAndUpdate(userId, {
        $addToSet: { wishlist: new Types.ObjectId(listingId) },
      });
      return { saved: true, listingId };
    }
  },

  async removeFromWishlist(userId: string, listingId: string) {
    if (!Types.ObjectId.isValid(listingId)) {
      throw new AppError(400, 'Invalid listing ID');
    }
    await UserModel.findByIdAndUpdate(userId, {
      $pull: { wishlist: new Types.ObjectId(listingId) },
    });
    return { saved: false, listingId };
  },

  // --- Admin User Management ---
  async adminListUsers(query: { search?: string; role?: string }) {
    const filter: Record<string, unknown> = {};
    if (query.role && ['user', 'seller', 'admin'].includes(query.role)) {
      filter.role = query.role;
    } else {
      filter.role = 'user';
    }
    if (query.search?.trim()) {
      const regex = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { email: regex }];
    }

    const users = await UserModel.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .lean();

    const userIds = users.map((u) => u._id);
    const orderCounts = await OrderModel.aggregate([
      { $match: { buyerId: { $in: userIds } } },
      { $group: { _id: '$buyerId', orderCount: { $sum: 1 }, totalSpent: { $sum: '$amount' } } },
    ]);
    const statsMap = new Map(orderCounts.map((o) => [String(o._id), o]));

    return users.map((u) => ({
      ...u,
      orderCount: statsMap.get(String(u._id))?.orderCount || 0,
      totalSpent: statsMap.get(String(u._id))?.totalSpent || 0,
    }));
  },

  async adminGetUserDetails(targetUserId: string) {
    if (!Types.ObjectId.isValid(targetUserId)) {
      throw new AppError(400, 'Invalid user ID');
    }
    const user = await UserModel.findById(targetUserId).select('-password').lean();
    if (!user) throw new AppError(404, 'User not found');

    const orders = await OrderModel.find({ buyerId: new Types.ObjectId(targetUserId) })
      .populate('listingId', 'title price status')
      .populate('sellerId', 'name businessName email')
      .sort({ createdAt: -1 })
      .lean();

    return { user, orders };
  },

  async adminSetBanStatus(adminId: string, targetUserId: string, isBanned: boolean) {
    if (!Types.ObjectId.isValid(targetUserId)) {
      throw new AppError(400, 'Invalid user ID');
    }
    if (adminId === targetUserId) {
      throw new AppError(400, 'You cannot ban your own admin account');
    }
    const target = await UserModel.findById(targetUserId);
    if (!target) throw new AppError(404, 'User not found');
    if (target.role === 'admin') {
      throw new AppError(400, 'Admin accounts cannot be banned');
    }

    target.isBanned = isBanned;
    await target.save();
    return UserModel.findById(targetUserId).select('-password').lean();
  },

  async adminPromoteUserToSeller(adminId: string, targetUserId: string) {
    if (!Types.ObjectId.isValid(targetUserId)) {
      throw new AppError(400, 'Invalid user ID');
    }
    const target = await UserModel.findById(targetUserId);
    if (!target) throw new AppError(404, 'User not found');
    if (target.role === 'admin') {
      throw new AppError(400, 'Cannot change an admin account role');
    }

    target.role = 'seller';
    target.sellerStatus = 'approved';
    if (!target.businessName) {
      target.businessName = `${target.name}'s Store`;
    }
    await target.save();

    await SellerApplicationModel.updateMany(
      { userId: target._id, status: 'pending' },
      {
        $set: {
          status: 'approved',
          reviewedBy: new Types.ObjectId(adminId),
          reviewedAt: new Date(),
        },
      }
    );

    await NotificationService.create({
      userId: target._id,
      type: 'seller_approved',
      title: 'Promoted to Approved Seller',
      message: 'An administrator has upgraded your account to an approved seller on Bechedaw.com.',
      link: '/dashboard/seller',
    });

    return UserModel.findById(targetUserId).select('-password').lean();
  },

  // --- Admin Seller Management ---
  async adminListSellers(query: { sellerStatus?: string; search?: string }) {
    const filter: Record<string, unknown> = { role: 'seller' };
    if (
      query.sellerStatus &&
      ['pending', 'approved', 'rejected'].includes(query.sellerStatus)
    ) {
      filter.sellerStatus = query.sellerStatus;
    }
    if (query.search?.trim()) {
      const regex = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { email: regex }, { businessName: regex }];
    }

    const sellers = await UserModel.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .lean();

    const sellerIds = sellers.map((s) => s._id);
    const [listingCounts, salesStats] = await Promise.all([
      ListingModel.aggregate([
        { $match: { sellerId: { $in: sellerIds }, isDeleted: false } },
        { $group: { _id: '$sellerId', totalListings: { $sum: 1 } } },
      ]),
      OrderModel.aggregate([
        { $match: { sellerId: { $in: sellerIds }, paymentStatus: 'paid' } },
        { $group: { _id: '$sellerId', totalSales: { $sum: 1 }, revenue: { $sum: '$amount' } } },
      ]),
    ]);

    const listingMap = new Map(listingCounts.map((l) => [String(l._id), l.totalListings]));
    const salesMap = new Map(salesStats.map((s) => [String(s._id), s]));

    return sellers.map((s) => ({
      ...s,
      totalListings: listingMap.get(String(s._id)) || 0,
      totalSales: salesMap.get(String(s._id))?.totalSales || 0,
      revenue: salesMap.get(String(s._id))?.revenue || 0,
    }));
  },

  async adminGetSellerDetails(sellerId: string) {
    if (!Types.ObjectId.isValid(sellerId)) {
      throw new AppError(400, 'Invalid seller ID');
    }
    const seller = await UserModel.findById(sellerId).select('-password').lean();
    if (!seller) throw new AppError(404, 'Seller not found');

    const [listings, sales, applications] = await Promise.all([
      ListingModel.find({ sellerId: new Types.ObjectId(sellerId), isDeleted: false })
        .populate('categoryId', 'name')
        .sort({ createdAt: -1 })
        .lean(),
      OrderModel.find({ sellerId: new Types.ObjectId(sellerId) })
        .populate('buyerId', 'name email')
        .populate('listingId', 'title price')
        .sort({ createdAt: -1 })
        .lean(),
      SellerApplicationModel.find({ userId: new Types.ObjectId(sellerId) })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    return { seller, listings, sales, applications };
  },

  async adminUpdateSellerStanding(
    sellerId: string,
    action: 'suspend' | 'ban' | 'reinstate',
    reason?: string
  ) {
    if (!Types.ObjectId.isValid(sellerId)) {
      throw new AppError(400, 'Invalid seller ID');
    }
    const seller = await UserModel.findById(sellerId);
    if (!seller || seller.role !== 'seller') {
      throw new AppError(404, 'Seller account not found');
    }

    if (action === 'ban') {
      seller.isBanned = true;
      seller.sellerStatus = 'rejected';
    } else if (action === 'suspend') {
      seller.sellerStatus = 'rejected';
    } else if (action === 'reinstate') {
      seller.isBanned = false;
      seller.sellerStatus = 'approved';
    }

    await seller.save();

    await NotificationService.create({
      userId: seller._id,
      type: action === 'reinstate' ? 'seller_approved' : 'seller_rejected',
      title:
        action === 'reinstate'
          ? 'Seller Account Reinstated'
          : action === 'ban'
            ? 'Seller Account Banned'
            : 'Seller Privileges Suspended',
      message:
        reason ||
        (action === 'reinstate'
          ? 'Your seller privileges have been restored.'
          : 'Your seller privileges were updated by an administrator.'),
      link: '/dashboard/seller',
    });

    return UserModel.findById(sellerId).select('-password').lean();
  },
};
