import type { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync.js';
import { sendResponse } from '../../utils/sendResponse.js';
import { ListingService } from './listing.service.js';
import type { ListingCondition } from './listing.model.js';

export const ListingController = {
  searchPublic: catchAsync(async (req: Request, res: Response) => {
    const result = await ListingService.searchPublicListings({
      search: req.query.search as string | undefined,
      category: req.query.category as string | undefined,
      minPrice: req.query.minPrice !== undefined ? Number(req.query.minPrice) : undefined,
      maxPrice: req.query.maxPrice !== undefined ? Number(req.query.maxPrice) : undefined,
      condition: req.query.condition as ListingCondition | undefined,
      location: req.query.location as string | undefined,
      featured: req.query.featured as string | undefined,
      sort: req.query.sort as string | undefined,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 12,
    });
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Listings fetched successfully',
      meta: result.meta,
      data: result.items,
    });
  }),

  getFeatured: catchAsync(async (req: Request, res: Response) => {
    const limit = Number(req.query.limit) || 8;
    const result = await ListingService.searchPublicListings({
      featured: 'true',
      sort: 'newest',
      page: 1,
      limit,
    });
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Featured listings fetched successfully',
      meta: result.meta,
      data: result.items,
    });
  }),

  getLocations: catchAsync(async (_req: Request, res: Response) => {
    const data = await ListingService.getLocations();
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Locations fetched successfully',
      data,
    });
  }),

  getById: catchAsync(async (req: Request, res: Response) => {
    const data = await ListingService.getListingDetails(
      req.params.id,
      req.user ? { id: req.user.id, role: req.user.role } : undefined
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Listing fetched successfully',
      data,
    });
  }),

  getSellerMine: catchAsync(async (req: Request, res: Response) => {
    const data = await ListingService.getSellerListings(req.user!.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Your listings fetched successfully',
      data,
    });
  }),

  create: catchAsync(async (req: Request, res: Response) => {
    const data = await ListingService.createListing(req.user!.id, req.body);
    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: 'Listing created and submitted for admin approval',
      data,
    });
  }),

  update: catchAsync(async (req: Request, res: Response) => {
    const data = await ListingService.updateSellerListing(
      req.user!.id,
      req.params.id,
      req.body
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Listing updated successfully',
      data,
    });
  }),

  removeSeller: catchAsync(async (req: Request, res: Response) => {
    const data = await ListingService.softDeleteSellerListing(req.user!.id, req.params.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Listing deleted successfully',
      data,
    });
  }),

  adminList: catchAsync(async (req: Request, res: Response) => {
    const result = await ListingService.adminListListings({
      search: req.query.search as string | undefined,
      category: req.query.category as string | undefined,
      status: req.query.status as string | undefined,
      condition: req.query.condition as string | undefined,
      location: req.query.location as string | undefined,
      sort: req.query.sort as string | undefined,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 15,
    });
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'All listings fetched successfully',
      meta: result.meta,
      data: result.items,
    });
  }),

  adminModerate: catchAsync(async (req: Request, res: Response) => {
    const data = await ListingService.adminModerateListing(
      req.params.id,
      req.body.status,
      req.body.reason
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: `Listing ${req.body.status} successfully`,
      data,
    });
  }),

  adminToggleFeatured: catchAsync(async (req: Request, res: Response) => {
    const data = await ListingService.adminToggleFeatured(
      req.params.id,
      req.body.isFeatured
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: req.body.isFeatured ? 'Listing marked as featured' : 'Listing unfeatured',
      data,
    });
  }),

  adminRemove: catchAsync(async (req: Request, res: Response) => {
    const data = await ListingService.adminRemoveListing(
      req.params.id,
      req.body?.reason as string | undefined
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Listing removed successfully',
      data,
    });
  }),
};
