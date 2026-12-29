import { z } from 'zod';

export const ALLOWED_PUBLIC_IMAGE_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const ALLOWED_NID_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export const nidFileParamSchema = z.object({
  fileId: z.string().min(1, 'File ID is required'),
});
