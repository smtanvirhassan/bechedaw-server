import { z } from 'zod';

export const createReviewSchema = z
  .object({
    orderId: z.string().trim().min(1, 'Order ID is required'),
    rating: z.coerce.number().int().min(1, 'Rating must be between 1 and 5').max(5),
    comment: z.string().trim().min(5, 'Review comment must be at least 5 characters').max(1500),
  })
  .strict();

export const reviewIdParamSchema = z.object({
  id: z.string().min(1, 'Review ID is required'),
});

export const sellerIdParamSchema = z.object({
  sellerId: z.string().min(1, 'Seller ID is required'),
});
