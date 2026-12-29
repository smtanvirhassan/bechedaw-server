import { z } from 'zod';

const conditionEnum = z.enum(['new', 'like-new', 'used', 'refurbished']);

export const createListingSchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(160),
    description: z
      .string()
      .trim()
      .min(15, 'Description must be at least 15 characters')
      .max(4000),
    images: z
      .array(z.string().trim().url('Each image must be a valid URL'))
      .min(1, 'At least one product image is required')
      .max(8, 'Maximum 8 images allowed'),
    price: z.coerce.number().positive('Price must be greater than 0 BDT').max(50000000),
    categoryId: z.string().trim().min(1, 'Category is required'),
    condition: conditionEnum,
    location: z.string().trim().min(2, 'Location is required').max(120),
  })
  .strict(); // Prevents client from injecting sellerId, status, isFeatured, views

export const updateListingSchema = z
  .object({
    title: z.string().trim().min(3).max(160).optional(),
    description: z.string().trim().min(15).max(4000).optional(),
    images: z
      .array(z.string().trim().url('Each image must be a valid URL'))
      .min(1)
      .max(8)
      .optional(),
    price: z.coerce.number().positive().max(50000000).optional(),
    categoryId: z.string().trim().min(1).optional(),
    condition: conditionEnum.optional(),
    location: z.string().trim().min(2).max(120).optional(),
  })
  .strict();

export const adminModerateListingSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  reason: z.string().trim().max(500).optional(),
});

export const adminFeatureListingSchema = z.object({
  isFeatured: z.boolean(),
});

export const listingQuerySchema = z.object({
  search: z.string().trim().optional(),
  category: z.string().trim().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  condition: z.enum(['new', 'like-new', 'used', 'refurbished']).optional(),
  location: z.string().trim().optional(),
  featured: z.enum(['true', 'false']).optional(),
  status: z.enum(['pending', 'approved', 'rejected', 'sold', 'active']).optional(),
  sort: z
    .enum(['price_asc', 'price_desc', 'newest', 'oldest', 'views', 'popular'])
    .optional()
    .default('newest'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(12),
});

export const listingIdParamSchema = z.object({
  id: z.string().min(1, 'Listing ID is required'),
});
