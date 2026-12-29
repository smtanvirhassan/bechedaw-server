import mongoose, { Schema, Types, type Document, type Model } from 'mongoose';

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export interface IPayment extends Document {
  _id: Types.ObjectId;
  orderId: Types.ObjectId;
  transactionId: string;
  amount: number;
  method: string;
  status: PaymentStatus;
  gatewayResponse: Record<string, unknown>;
  createdAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    transactionId: { type: String, required: true, unique: true, trim: true },
    amount: { type: Number, required: true, min: 1 },
    method: { type: String, required: true, default: 'stripe', trim: true },
    status: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
      index: true,
    },
    gatewayResponse: { type: Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'payments',
  }
);

// Prevent multiple successful paid records for the same order
paymentSchema.index(
  { orderId: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: 'paid' } }
);

export const PaymentModel: Model<IPayment> =
  (mongoose.models.Payment as Model<IPayment>) ||
  mongoose.model<IPayment>('Payment', paymentSchema);
