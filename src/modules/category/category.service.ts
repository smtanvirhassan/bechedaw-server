import { Types } from 'mongoose';
import { AppError } from '../../utils/AppError.js';
import { CategoryModel } from './category.model.js';
import { ListingModel } from '../listing/listing.model.js';

export const CategoryService = {
  async listPublicCategories() {
    return CategoryModel.aggregate([
      { $match: { isActive: true } },
      {
        $lookup: {
          from: 'listings',
          let: { catId: '$_id' },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ['$categoryId', '$$catId'] },
                isDeleted: false,
                status: { $in: ['approved', 'active'] },
              },
            },
            { $count: 'count' },
          ],
          as: 'listingStats',
        },
      },
      {
        $project: {
          _id: 1,
          name: 1,
          description: 1,
          image: 1,
          isActive: 1,
          createdAt: 1,
          listingCount: {
            $ifNull: [{ $arrayElemAt: ['$listingStats.count', 0] }, 0],
          },
        },
      },
      { $sort: { listingCount: -1, name: 1 } },
    ]);
  },

  async getCategoryById(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'Invalid category ID');
    }
    const category = await CategoryModel.findById(id).lean();
    if (!category) {
      throw new AppError(404, 'Category not found');
    }
    const listingCount = await ListingModel.countDocuments({
      categoryId: category._id,
      isDeleted: false,
      status: { $in: ['approved', 'active'] },
    });
    return { ...category, listingCount };
  },

  async adminListAllCategories() {
    return CategoryModel.aggregate([
      {
        $lookup: {
          from: 'listings',
          let: { catId: '$_id' },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ['$categoryId', '$$catId'] },
                isDeleted: false,
              },
            },
            { $count: 'count' },
          ],
          as: 'listingStats',
        },
      },
      {
        $project: {
          _id: 1,
          name: 1,
          description: 1,
          image: 1,
          isActive: 1,
          createdAt: 1,
          listingCount: {
            $ifNull: [{ $arrayElemAt: ['$listingStats.count', 0] }, 0],
          },
        },
      },
      { $sort: { createdAt: -1 } },
    ]);
  },

  async createCategory(payload: {
    name: string;
    description: string;
    image: string;
    isActive?: boolean;
  }) {
    const existing = await CategoryModel.findOne({
      name: new RegExp(`^${payload.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    }).lean();
    if (existing) {
      throw new AppError(409, 'A category with this name already exists');
    }
    return CategoryModel.create(payload);
  },

  async updateCategory(
    id: string,
    payload: {
      name?: string;
      description?: string;
      image?: string;
      isActive?: boolean;
    }
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'Invalid category ID');
    }
    const updated = await CategoryModel.findByIdAndUpdate(
      id,
      { $set: payload },
      { new: true, runValidators: true }
    ).lean();
    if (!updated) {
      throw new AppError(404, 'Category not found');
    }
    return updated;
  },

  async deleteCategory(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'Invalid category ID');
    }
    const attachedCount = await ListingModel.countDocuments({
      categoryId: new Types.ObjectId(id),
      isDeleted: false,
    });
    if (attachedCount > 0) {
      throw new AppError(
        409,
        `Cannot delete category because ${attachedCount} listing(s) are still attached to it`
      );
    }
    const deleted = await CategoryModel.findByIdAndDelete(id).lean();
    if (!deleted) {
      throw new AppError(404, 'Category not found');
    }
    return deleted;
  },
};
