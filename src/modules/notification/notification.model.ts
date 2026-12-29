import mongoose, { Schema, Types, type Document, type Model } from 'mongoose';

export type NotificationType =
  | 'listing_approved'
  | 'listing_rejected'
  | 'seller_approved'
  | 'seller_rejected'
  | 'order_placed'
  | 'payment_success'
  | 'order_status_updated'
  | 'refund_processed'
  | 'system';

export interface INotification extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  isRead: boolean;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: [
        'listing_approved',
        'listing_rejected',
        'seller_approved',
        'seller_rejected',
        'order_placed',
        'payment_success',
        'order_status_updated',
        'refund_processed',
        'system',
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    link: { type: String, default: '' },
    isRead: { type: Boolean, default: false, index: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'notifications',
  }
);

notificationSchema.index({ userId: 1, createdAt: -1 });

export const NotificationModel: Model<INotification> =
  (mongoose.models.Notification as Model<INotification>) ||
  mongoose.model<INotification>('Notification', notificationSchema);
