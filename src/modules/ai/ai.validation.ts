import { z } from 'zod';

export const chatRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Please enter a message for Bechedaw Assistant')
    .max(1000, 'Message is too long'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().max(1000),
      })
    )
    .max(10)
    .optional()
    .default([]),
});
