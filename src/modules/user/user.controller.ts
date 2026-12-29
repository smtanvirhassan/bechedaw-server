import type { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync.js';
import { sendResponse } from '../../utils/sendResponse.js';
import { UserService } from './user.service.js';

export const UserController = {
  register: catchAsync(async (req: Request, res: Response) => {
    const { user, setCookies } = await UserService.registerAccount(req.body);
    if (setCookies.length > 0) {
      res.setHeader('Set-Cookie', setCookies);
    }
    sendResponse(res, {
      statusCode: 201,
      success: true,
      message:
        req.body.accountType === 'sell'
          ? 'Seller account registered and submitted for admin approval'
          : 'Account registered successfully',
      data: user,
    });
  }),

  getMe: catchAsync(async (req: Request, res: Response) => {
    const data = await UserService.getMyProfile(req.user!.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Profile fetched successfully',
      data,
    });
  }),

  updateMe: catchAsync(async (req: Request, res: Response) => {
    const data = await UserService.updateMyProfile(req.user!.id, req.user!.role, req.body);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Profile updated successfully',
      data,
    });
  }),

  getWishlist: catchAsync(async (req: Request, res: Response) => {
    const data = await UserService.getWishlist(req.user!.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Wishlist fetched successfully',
      data,
    });
  }),

  toggleWishlist: catchAsync(async (req: Request, res: Response) => {
    const data = await UserService.toggleWishlist(req.user!.id, req.params.listingId);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: data.saved ? 'Added to wishlist' : 'Removed from wishlist',
      data,
    });
  }),

  removeWishlist: catchAsync(async (req: Request, res: Response) => {
    const data = await UserService.removeFromWishlist(req.user!.id, req.params.listingId);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Removed from wishlist',
      data,
    });
  }),

  // Admin endpoints
  adminListUsers: catchAsync(async (req: Request, res: Response) => {
    const data = await UserService.adminListUsers({
      search: req.query.search as string | undefined,
      role: req.query.role as string | undefined,
    });
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Users fetched successfully',
      data,
    });
  }),

  adminGetUserDetails: catchAsync(async (req: Request, res: Response) => {
    const data = await UserService.adminGetUserDetails(req.params.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'User details fetched successfully',
      data,
    });
  }),

  adminSetBanStatus: catchAsync(async (req: Request, res: Response) => {
    const data = await UserService.adminSetBanStatus(
      req.user!.id,
      req.params.id,
      req.body.isBanned
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: req.body.isBanned ? 'User banned successfully' : 'User unbanned successfully',
      data,
    });
  }),

  adminPromoteToSeller: catchAsync(async (req: Request, res: Response) => {
    const data = await UserService.adminPromoteUserToSeller(req.user!.id, req.params.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'User promoted to approved seller',
      data,
    });
  }),

  adminListSellers: catchAsync(async (req: Request, res: Response) => {
    const data = await UserService.adminListSellers({
      sellerStatus: req.query.sellerStatus as string | undefined,
      search: req.query.search as string | undefined,
    });
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Sellers fetched successfully',
      data,
    });
  }),

  adminGetSellerDetails: catchAsync(async (req: Request, res: Response) => {
    const data = await UserService.adminGetSellerDetails(req.params.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Seller details fetched successfully',
      data,
    });
  }),

  adminUpdateSellerStanding: catchAsync(async (req: Request, res: Response) => {
    const data = await UserService.adminUpdateSellerStanding(
      req.params.id,
      req.body.action,
      req.body.reason
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Seller status updated successfully',
      data,
    });
  }),
};
