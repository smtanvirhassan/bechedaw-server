import { z } from 'zod';

export const analyticsRangeQuerySchema = z.object({
  months: z.coerce.number().int().min(1).max(24).optional().default(6),
});
