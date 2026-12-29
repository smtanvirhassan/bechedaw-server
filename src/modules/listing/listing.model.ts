import mongoose, { Schema, Types, type Document, type Model } from 'mongoose';

export type ListingCondition = 'new' | 'like-new' | 'used' | 'refurbished';
export type ListingStatus = 'pending' | 'approved' | 'rejected' | 'sold' | 'active';

export interface IListing extends Document {
  _id: Types.ObjectId;
  title: string;
  description: string;
  images: string[];
  price: number;
  categoryId: Types.ObjectId;
  condition: ListingCondition;
  location: string;
  sellerId: Types.ObjectId;
  status: ListingStatus;
  isFeatured: boolean;
  views: number;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const listingSchema = new Schema<IListing>(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, trim: true, maxlength: 4000 },
    images: {
      type: [String],
      required: true,
      validate: {
        validator: (arr: string[]) => Array.isArray(arr) && arr.length >= 1 && arr.length <= 8,
        message: 'Listing must have between 1 and 8 images',
      },
    },
    price: { type: Number, required: true, min: 1 },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    condition: {
      type: String,
      enum: ['new', 'like-new', 'used', 'refurbished'],
      required: true,
      index: true,
    },
    location: { type: String, required: true, trim: true, index: true },
    sellerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'sold', 'active'],
      default: 'pending',
      index: true,
    },
    isFeatured: { type: Boolean, default: false, index: true },
    views: { type: Number, default: 0, min: 0 },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  {
    timestamps: true,
    collection: 'listings',
  }
);

listingSchema.index({ title: 'text', description: 'text', location: 'text' });
listingSchema.index({ status: 1, isDeleted: 1, price: 1 });
listingSchema.index({ status: 1, isDeleted: 1, createdAt: -1 });
listingSchema.index({ status: 1, isDeleted: 1, views: -1 });

export const ListingModel: Model<IListing> =
  (mongoose.models.Listing as Model<IListing>) ||
  mongoose.model<IListing>('Listing', listingSchema);
