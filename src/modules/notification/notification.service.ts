import { Types } from 'mongoose';
import {
  NotificationModel,
  type NotificationType,
} from './notification.model.js';
import { AppError } from '../../utils/AppError.js';

export interface CreateNotificationInput {
  userId: string | Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  metadata?: Record<string, unknown>;
}

export const NotificationService = {
  async create(input: CreateNotificationInput) {
    return NotificationModel.create({
      userId: new Types.ObjectId(String(input.userId)),
      type: input.type,
      title: input.title,
      message: input.message,
      link: input.link || '',
      metadata: input.metadata || {},
    });
  },

  async listForUser(userId: string, limit = 30) {
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const [items, unreadCount] = await Promise.all([
      NotificationModel.find({ userId: new Types.ObjectId(userId) })
        .sort({ createdAt: -1 })
        .limit(safeLimit)
        .lean(),
      NotificationModel.countDocuments({
        userId: new Types.ObjectId(userId),
        isRead: false,
      }),
    ]);

    return { items, unreadCount };
  },

  async markRead(userId: string, notificationId: string) {
    if (!Types.ObjectId.isValid(notificationId)) {
      throw new AppError(400, 'Invalid notification ID');
    }
    const updated = await NotificationModel.findOneAndUpdate(
      { _id: new Types.ObjectId(notificationId), userId: new Types.ObjectId(userId) },
      { $set: { isRead: true } },
      { new: true }
    ).lean();

    if (!updated) {
      throw new AppError(404, 'Notification not found');
    }
    return updated;
  },

  async markAllRead(userId: string) {
    await NotificationModel.updateMany(
      { userId: new Types.ObjectId(userId), isRead: false },
      { $set: { isRead: true } }
    );
    return { updated: true };
  },
};
