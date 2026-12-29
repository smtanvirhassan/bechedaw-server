import mongoose, { Schema, Types, type Document, type Model } from 'mongoose';

export type UserRole = 'admin' | 'user' | 'seller';
export type SellerStatus = 'pending' | 'approved' | 'rejected';

export interface IUser extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  password?: string;
  profileImage?: string;
  phone?: string;
  address?: string;
  role: UserRole;
  sellerStatus?: SellerStatus | null;
  businessName?: string;
  businessDescription?: string;
  isBanned: boolean;
  wishlist: Types.ObjectId[];
  emailVerified?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, select: false },
    profileImage: { type: String, default: '' },
    phone: { type: String, default: '', trim: true },
    address: { type: String, default: '', trim: true },
    role: {
      type: String,
      enum: ['admin', 'user', 'seller'],
      default: 'user',
      index: true,
    },
    sellerStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', null],
      default: null,
      index: true,
    },
    businessName: { type: String, default: '', trim: true },
    businessDescription: { type: String, default: '', trim: true },
    isBanned: { type: Boolean, default: false, index: true },
    wishlist: [{ type: Schema.Types.ObjectId, ref: 'Listing' }],
    emailVerified: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    collection: 'users',
  }
);

export const UserModel: Model<IUser> =
  (mongoose.models.User as Model<IUser>) || mongoose.model<IUser>('User', userSchema);
