import { z } from 'zod';

export const createCheckoutOrderSchema = z
  .object({
    listingId: z.string().trim().min(1, 'Listing ID is required'),
    shippingAddress: z
      .string()
      .trim()
      .min(10, 'Please provide a complete shipping address (at least 10 characters)')
      .max(500),
  })
  .strict(); // Clients can NEVER send amount, buyerId, sellerId

export const orderIdParamSchema = z.object({
  id: z.string().min(1, 'Order ID is required'),
});

export const adminOrderQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: z
    .enum(['pending', 'confirmed', 'shipped', 'delivered', 'cancelled', 'refunded'])
    .optional(),
  paymentStatus: z.enum(['unpaid', 'paid', 'failed', 'refunded']).optional(),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
});

export const refundOrderSchema = z.object({
  reason: z.string().trim().max(500).optional(),
  restoreListing: z.boolean().optional().default(false),
});
