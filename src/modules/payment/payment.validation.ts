import { z } from 'zod';

export const verifySessionSchema = z.object({
  sessionId: z.string().trim().min(1, 'Stripe session ID is required'),
  orderId: z.string().trim().min(1, 'Order ID is required'),
});
