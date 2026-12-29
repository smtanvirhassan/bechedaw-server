import type { Request, Response } from 'express';
import { AppError } from '../../utils/AppError.js';
import { catchAsync } from '../../utils/catchAsync.js';
import { sendResponse } from '../../utils/sendResponse.js';
import { UploadService } from './upload.service.js';

export const UploadController = {
  uploadPublicImage: catchAsync(async (req: Request, res: Response) => {
    if (!req.file) {
      throw new AppError(400, 'Image file is required');
    }
    const data = await UploadService.uploadPublicImageToImgBB(req.file);
    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: 'Image uploaded successfully',
      data,
    });
  }),

  uploadMultipleImages: catchAsync(async (req: Request, res: Response) => {
    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length === 0) {
      throw new AppError(400, 'At least one image file is required');
    }
    const results = await Promise.all(
      files.map((file) => UploadService.uploadPublicImageToImgBB(file))
    );
    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: 'Images uploaded successfully',
      data: { urls: results.map((r) => r.url) },
    });
  }),

  uploadPrivateNid: catchAsync(async (req: Request, res: Response) => {
    if (!req.file) {
      throw new AppError(400, 'NID or verification document file is required');
    }
    const data = await UploadService.uploadPrivateNidToGridFS(req.file, req.user!.id);
    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: 'Verification document uploaded securely',
      data,
    });
  }),

  streamPrivateNid: catchAsync(async (req: Request, res: Response) => {
    const { stream, contentType, filename } = await UploadService.getPrivateNidStream(
      req.params.fileId,
      req.user!.id,
      req.user!.role
    );
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    stream.pipe(res);
  }),
};
