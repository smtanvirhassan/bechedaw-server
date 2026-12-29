import { Types } from 'mongoose';
import { AppError } from '../../utils/AppError.js';
import { UserModel } from '../user/user.model.js';
import { NotificationService } from '../notification/notification.service.js';
import { SellerApplicationModel } from './sellerApplication.model.js';

export const SellerApplicationService = {
  async submitApplication(
    userId: string,
    payload: {
      businessName: string;
      businessDescription: string;
      nidOrDocument: string;
    }
  ) {
    const user = await UserModel.findById(userId);
    if (!user) throw new AppError(404, 'User not found');

    if (user.role === 'admin') {
      throw new AppError(400, 'Admin accounts cannot apply to become a seller');
    }

    if (user.role === 'seller' && user.sellerStatus === 'approved') {
      throw new AppError(400, 'Your account is already an approved seller');
    }

    const existingPending = await SellerApplicationModel.findOne({
      userId: user._id,
      status: 'pending',
    });

    if (existingPending) {
      // Allow pending seller who registered without NID to attach their NID & update details
      if (!existingPending.nidOrDocument && payload.nidOrDocument) {
        existingPending.businessName = payload.businessName;
        existingPending.businessDescription = payload.businessDescription;
        existingPending.nidOrDocument = payload.nidOrDocument;
        await existingPending.save();
        return existingPending.toObject();
      }
      throw new AppError(
        409,
        'You already have a pending seller application under review'
      );
    }

    const application = await SellerApplicationModel.create({
      userId: user._id,
      businessName: payload.businessName,
      businessDescription: payload.businessDescription,
      nidOrDocument: payload.nidOrDocument,
      status: 'pending',
    });

    return application.toObject();
  },

  async getMyApplication(userId: string) {
    const [application, user] = await Promise.all([
      SellerApplicationModel.findOne({ userId: new Types.ObjectId(userId) })
        .sort({ createdAt: -1 })
        .lean(),
      UserModel.findById(userId).select('role sellerStatus businessName businessDescription').lean(),
    ]);

    return {
      application,
      role: user?.role || 'user',
      sellerStatus: user?.sellerStatus ?? null,
    };
  },

  async adminListApplications(status?: string) {
    const filter: Record<string, unknown> = {};
    if (status && ['pending', 'approved', 'rejected'].includes(status)) {
      filter.status = status;
    }

    return SellerApplicationModel.find(filter)
      .populate('userId', 'name email profileImage phone address role sellerStatus isBanned')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 })
      .lean();
  },

  async adminApproveApplication(adminId: string, applicationId: string) {
    if (!Types.ObjectId.isValid(applicationId)) {
      throw new AppError(400, 'Invalid application ID');
    }

    const app = await SellerApplicationModel.findById(applicationId);
    if (!app) throw new AppError(404, 'Seller application not found');
    if (app.status !== 'pending') {
      throw new AppError(400, `Application has already been ${app.status}`);
    }

    app.status = 'approved';
    app.reviewedBy = new Types.ObjectId(adminId);
    app.reviewedAt = new Date();
    await app.save();

    await UserModel.findByIdAndUpdate(app.userId, {
      $set: {
        role: 'seller',
        sellerStatus: 'approved',
        businessName: app.businessName,
        businessDescription: app.businessDescription,
      },
    });

    await NotificationService.create({
      userId: app.userId,
      type: 'seller_approved',
      title: 'Seller Application Approved!',
      message: `Congratulations! Your seller application for "${app.businessName}" has been approved. You can now create listings.`,
      link: '/dashboard/seller',
    });

    return app.toObject();
  },

  async adminRejectApplication(adminId: string, applicationId: string, reason?: string) {
    if (!Types.ObjectId.isValid(applicationId)) {
      throw new AppError(400, 'Invalid application ID');
    }

    const app = await SellerApplicationModel.findById(applicationId);
    if (!app) throw new AppError(404, 'Seller application not found');
    if (app.status !== 'pending') {
      throw new AppError(400, `Application has already been ${app.status}`);
    }

    app.status = 'rejected';
    app.rejectionReason = reason || 'Application did not meet verification criteria.';
    app.reviewedBy = new Types.ObjectId(adminId);
    app.reviewedAt = new Date();
    await app.save();

    // Per PDF p.6: On rejection, the user stays as a user (or pending seller becomes rejected)
    const applicant = await UserModel.findById(app.userId);
    if (applicant) {
      if (applicant.role === 'seller' && applicant.sellerStatus === 'pending') {
        applicant.sellerStatus = 'rejected';
      } else {
        applicant.role = 'user';
        applicant.sellerStatus = null;
      }
      await applicant.save();
    }

    await NotificationService.create({
      userId: app.userId,
      type: 'seller_rejected',
      title: 'Seller Application Rejected',
      message: `Your seller application for "${app.businessName}" was not approved. ${app.rejectionReason}`,
      link: '/dashboard/user/become-seller',
    });

    return app.toObject();
  },
};
