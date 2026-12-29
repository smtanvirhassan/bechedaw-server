import { z } from 'zod';

export const createSellerApplicationSchema = z.object({
  businessName: z
    .string()
    .trim()
    .min(2, 'Business name must be at least 2 characters')
    .max(150),
  businessDescription: z
    .string()
    .trim()
    .min(20, 'Business description must be at least 20 characters')
    .max(2000),
  nidOrDocument: z.string().trim().min(1, 'NID or verification document is required'),
});

export const applicationIdParamSchema = z.object({
  id: z.string().min(1, 'Application ID is required'),
});

export const rejectApplicationSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});
