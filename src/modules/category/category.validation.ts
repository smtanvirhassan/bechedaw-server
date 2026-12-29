import { z } from 'zod';

export const createCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name must be at least 2 characters').max(80),
  description: z.string().trim().min(5, 'Description must be at least 5 characters').max(500),
  image: z.string().trim().url('Category image must be a valid URL'),
  isActive: z.boolean().optional().default(true),
});

export const updateCategorySchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().min(5).max(500).optional(),
  image: z.string().trim().url('Category image must be a valid URL').optional(),
  isActive: z.boolean().optional(),
});

export const categoryIdParamSchema = z.object({
  id: z.string().min(1, 'Category ID is required'),
});
