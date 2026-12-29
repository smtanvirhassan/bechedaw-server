import mongoose, { Schema, Types, type Document, type Model } from 'mongoose';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded';

export type OrderPaymentStatus = 'unpaid' | 'paid' | 'failed' | 'refunded';

export interface IListingSnapshot {
  title: string;
  image: string;
  price: number;
  condition: string;
  location: string;
}

export interface IOrder extends Document {
  _id: Types.ObjectId;
  buyerId: Types.ObjectId;
  sellerId: Types.ObjectId;
  listingId: Types.ObjectId;
  listingSnapshot: IListingSnapshot;
  amount: number;
  status: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  shippingAddress: string;
  stripeSessionId?: string;
  shippedAt?: Date | null;
  deliveredAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const orderSchema = new Schema<IOrder>(
  {
    buyerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sellerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    listingId: { type: Schema.Types.ObjectId, ref: 'Listing', required: true, index: true },
    listingSnapshot: {
      title: { type: String, required: true },
      image: { type: String, default: '' },
      price: { type: Number, required: true },
      condition: { type: String, default: '' },
      location: { type: String, default: '' },
    },
    amount: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled', 'refunded'],
      default: 'pending',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'paid', 'failed', 'refunded'],
      default: 'unpaid',
      index: true,
    },
    shippingAddress: { type: String, required: true, trim: true, maxlength: 500 },
    stripeSessionId: { type: String, sparse: true, unique: true },
    shippedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'orders',
  }
);

// Prevent two buyers from having paid/confirmed orders for the same single pre-owned listing
orderSchema.index(
  { listingId: 1, paymentStatus: 1 },
  { unique: true, partialFilterExpression: { paymentStatus: 'paid' } }
);
orderSchema.index({ buyerId: 1, createdAt: -1 });
orderSchema.index({ sellerId: 1, createdAt: -1 });

export const OrderModel: Model<IOrder> =
  (mongoose.models.Order as Model<IOrder>) ||
  mongoose.model<IOrder>('Order', orderSchema);
