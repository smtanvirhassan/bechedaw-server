import mongoose, { Schema, Types, type Document, type Model } from 'mongoose';

export type ApplicationStatus = 'pending' | 'approved' | 'rejected';

export interface ISellerApplication extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  businessName: string;
  businessDescription: string;
  nidOrDocument: string; // GridFS file ID (private, never public URL)
  status: ApplicationStatus;
  rejectionReason?: string;
  reviewedBy?: Types.ObjectId | null;
  reviewedAt?: Date | null;
  createdAt: Date;
}

const sellerApplicationSchema = new Schema<ISellerApplication>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    businessName: { type: String, required: true, trim: true, maxlength: 150 },
    businessDescription: { type: String, required: true, trim: true, maxlength: 2000 },
    nidOrDocument: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    rejectionReason: { type: String, default: '', trim: true },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'sellerApplications',
  }
);

sellerApplicationSchema.index({ userId: 1, createdAt: -1 });

export const SellerApplicationModel: Model<ISellerApplication> =
  (mongoose.models.SellerApplication as Model<ISellerApplication>) ||
  mongoose.model<ISellerApplication>('SellerApplication', sellerApplicationSchema);
