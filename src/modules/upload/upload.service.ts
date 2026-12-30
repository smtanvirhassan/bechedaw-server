import { ObjectId } from 'mongodb';
import { Readable } from 'node:stream';
import { getNidGridFSBucket } from '../../config/db.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { SellerApplicationModel } from '../sellerApplication/sellerApplication.model.js';
import {
  ALLOWED_NID_MIMES,
  ALLOWED_PUBLIC_IMAGE_MIMES,
} from './upload.validation.js';

export const UploadService = {
  async uploadPublicImageToImgBB(file: Express.Multer.File) {
    if (!env.imgbbApiKey) {
      throw new AppError(503, 'Image upload service is not configured');
    }

    if (!file.buffer || file.buffer.length === 0) {
      throw new AppError(400, 'Image file is empty');
    }

    if (
      !ALLOWED_PUBLIC_IMAGE_MIMES.includes(
        file.mimetype as (typeof ALLOWED_PUBLIC_IMAGE_MIMES)[number]
      )
    ) {
      throw new AppError(400, 'Only JPEG, PNG, and WebP images are allowed');
    }

    const base64 = file.buffer.toString('base64');
    const formData = new FormData();
    formData.append('image', base64);

    const response = await fetch(
      `https://api.imgbb.com/1/upload?key=${encodeURIComponent(env.imgbbApiKey)}`,
      {
        method: 'POST',
        body: formData,
      }
    );

    if (!response.ok) {
      throw new AppError(502, 'Failed to upload image to ImgBB');
    }

    const json = (await response.json()) as {
      success?: boolean;
      data?: { url?: string; display_url?: string; delete_url?: string };
    };

    const url = json.data?.display_url || json.data?.url;
    if (!json.success || !url) {
      throw new AppError(502, 'ImgBB returned an invalid response');
    }

    return { url };
  },

  async uploadPrivateNidToGridFS(file: Express.Multer.File, ownerId: string) {
    if (!file.buffer || file.buffer.length === 0) {
      throw new AppError(400, 'Verification document file is empty');
    }

    if (
      !ALLOWED_NID_MIMES.includes(
        file.mimetype as (typeof ALLOWED_NID_MIMES)[number]
      )
    ) {
      throw new AppError(400, 'NID/document must be a JPEG, PNG, WebP, or PDF file');
    }

    const bucket = getNidGridFSBucket();
    const safeName = `${ownerId}_${Date.now()}_${file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

    const fileId = await new Promise<string>((resolve, reject) => {
      const uploadStream = bucket.openUploadStream(safeName, {
        metadata: {
          ownerId,
          contentType: file.mimetype,
          originalName: file.originalname,
        },
      });

      Readable.from(file.buffer)
        .pipe(uploadStream)
        .on('error', (err) => reject(err))
        .on('finish', () => resolve(String(uploadStream.id)));
    });

    return { fileId };
  },

  async getPrivateNidStream(fileId: string, requesterId: string, requesterRole: string) {
    if (!ObjectId.isValid(fileId)) {
      throw new AppError(400, 'Invalid document ID');
    }

    const bucket = getNidGridFSBucket();
    const oid = new ObjectId(fileId);
    const files = await bucket.find({ _id: oid }).toArray();
    const fileDoc = files[0];

    if (!fileDoc) {
      throw new AppError(404, 'Document not found');
    }

    const ownerId = String(fileDoc.metadata?.ownerId || '');
    let isAuthorized = requesterRole === 'admin' || ownerId === requesterId;

    if (!isAuthorized) {
      const appDoc = await SellerApplicationModel.findOne({
        nidOrDocument: fileId,
        userId: new ObjectId(requesterId),
      }).lean();
      if (appDoc) {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      throw new AppError(403, 'You are not authorized to access this NID document');
    }

    const contentType = String(fileDoc.metadata?.contentType || 'application/octet-stream');
    const filename = String(fileDoc.metadata?.originalName || fileDoc.filename);
    const stream = bucket.openDownloadStream(oid);

    return { stream, contentType, filename };
  },
};
