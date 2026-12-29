import { z } from 'zod';

export const passwordSchema = z
  .string()
  .min(6, 'Password must be at least 6 characters long')
  .max(128, 'Password is too long')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  password: passwordSchema,
  profileImage: z.string().trim().url('Profile image must be a valid URL').optional().or(z.literal('')),
  accountType: z.enum(['buy', 'sell']).default('buy'),
  businessName: z.string().trim().max(150).optional(),
  businessDescription: z.string().trim().max(2000).optional(),
});

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120).optional(),
    profileImage: z.string().trim().url('Profile image must be a valid URL').optional().or(z.literal('')),
    phone: z.string().trim().max(30).optional(),
    address: z.string().trim().max(300).optional(),
    businessName: z.string().trim().max(150).optional(),
    businessDescription: z.string().trim().max(2000).optional(),
  })
  .strict(); // Rejects role, sellerStatus, isBanned, etc.

export const banUserSchema = z.object({
  isBanned: z.boolean(),
});

export const suspendSellerSchema = z.object({
  action: z.enum(['suspend', 'ban', 'reinstate']),
  reason: z.string().trim().max(500).optional(),
});

export const userIdParamSchema = z.object({
  id: z.string().min(1, 'User ID is required'),
});

export const listingIdParamSchema = z.object({
  listingId: z.string().min(1, 'Listing ID is required'),
});
