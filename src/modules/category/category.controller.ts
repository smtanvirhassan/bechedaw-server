import type { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync.js';
import { sendResponse } from '../../utils/sendResponse.js';
import { CategoryService } from './category.service.js';

export const CategoryController = {
  listPublic: catchAsync(async (_req: Request, res: Response) => {
    const data = await CategoryService.listPublicCategories();
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Categories fetched successfully',
      data,
    });
  }),

  getById: catchAsync(async (req: Request, res: Response) => {
    const data = await CategoryService.getCategoryById(req.params.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Category fetched successfully',
      data,
    });
  }),

  adminListAll: catchAsync(async (_req: Request, res: Response) => {
    const data = await CategoryService.adminListAllCategories();
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'All categories fetched successfully',
      data,
    });
  }),

  create: catchAsync(async (req: Request, res: Response) => {
    const data = await CategoryService.createCategory(req.body);
    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: 'Category created successfully',
      data,
    });
  }),

  update: catchAsync(async (req: Request, res: Response) => {
    const data = await CategoryService.updateCategory(req.params.id, req.body);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Category updated successfully',
      data,
    });
  }),

  remove: catchAsync(async (req: Request, res: Response) => {
    const data = await CategoryService.deleteCategory(req.params.id);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Category deleted successfully',
      data,
    });
  }),
};
