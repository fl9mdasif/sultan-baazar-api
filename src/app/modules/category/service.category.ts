import httpStatus from 'http-status';
import { escapeRegex } from '../../utils/escapeRegex';
import AppError from '../../errors/AppErrors';
import { TCategory } from './interface.category';
import { Category } from './model.category';
import { Product } from '../product/model.product';

const CATEGORY_SORTS: Record<string, Record<string, 1 | -1>> = {
  newest: { createdAt: -1 }, oldest: { createdAt: 1 }, nameAsc: { name: 1 }, nameDesc: { name: -1 },
};

// Create category
const createCategory = async (payload: TCategory) => {
  // Check for duplicate name (case-insensitive)
  const existingName = await Category.findOne({
    name: { $regex: `^${escapeRegex(payload.name)}$`, $options: 'i' },
  });
  if (existingName) {
    throw new AppError(
      httpStatus.CONFLICT,
      `A category named '${existingName.name}' already exists.`,
      'Duplicate name',
    );
  }

  // Check for duplicate slug
  const existingSlug = await Category.findOne({ slug: payload.slug });
  if (existingSlug) {
    throw new AppError(
      httpStatus.CONFLICT,
      `A category with slug '${payload.slug}' already exists.`,
      'Duplicate slug',
    );
  }

  const category = await Category.create(payload);
  return category;
};

// Get all categories
const getAllCategories = async (query: Record<string, unknown>, includeInactive = false) => {
  const { isActive, sort = 'nameAsc' } = query;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const filter: Record<string, any> = includeInactive ? {} : { isActive: true };
  if (includeInactive && isActive !== undefined) {
    filter.isActive = isActive === 'true' || isActive === true;
  }

  const categories = await Category.find(filter).sort(CATEGORY_SORTS[String(sort)] ?? CATEGORY_SORTS.nameAsc);
  return categories;
};

// Get single category by id or slug
const getSingleCategory = async (idOrSlug: string, includeInactive = false) => {
  // Try ObjectId first, fall back to slug
  const isObjectId = /^[a-f\d]{24}$/i.test(idOrSlug);
  const category = isObjectId
    ? await Category.findOne({ _id: idOrSlug, ...(includeInactive ? {} : { isActive: true }) })
    : await Category.findOne({ slug: idOrSlug, ...(includeInactive ? {} : { isActive: true }) });

  if (!category) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      'Category not found',
      'No category found with the given id or slug',
    );
  }
  return category;
};

// Update category
const updateCategory = async (
  id: string,
  payload: Partial<TCategory>,
) => {
  // If name is being changed, check for duplicate (case-insensitive)
  if (payload.name) {
    const existingName = await Category.findOne({
      name: { $regex: `^${escapeRegex(payload.name)}$`, $options: 'i' },
      _id: { $ne: id },
    });
    if (existingName) {
      throw new AppError(
        httpStatus.CONFLICT,
        `A category named '${existingName.name}' already exists.`,
        'Duplicate name',
      );
    }
  }

  // If slug is being changed, check for duplicate
  if (payload.slug) {
    const existingSlug = await Category.findOne({
      slug: payload.slug,
      _id: { $ne: id },
    });
    if (existingSlug) {
      throw new AppError(
        httpStatus.CONFLICT,
        `A category with slug '${payload.slug}' already exists.`,
        'Duplicate slug',
      );
    }
  }

  const updated = await Category.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  });

  if (!updated) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      'Category not found',
      'No category found with the given id',
    );
  }
  return updated;
};

// Delete category
const deleteCategory = async (id: string) => {
  const productCount = await Product.countDocuments({ category: id });
  if (productCount > 0) {
    throw new AppError(httpStatus.CONFLICT, 'Move or archive products in this category before deleting it', 'Category is in use');
  }
  const deleted = await Category.findByIdAndDelete(id);
  if (!deleted) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      'Category not found',
      'No category found with the given id',
    );
  }
  return deleted;
};

// Toggle isActive
const toggleCategoryStatus = async (id: string) => {
  const category = await Category.findById(id);
  if (!category) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      'Category not found',
      'No category found with the given id',
    );
  }
  category.isActive = !category.isActive;
  await category.save();
  return category;
};

export const categoryServices = {
  createCategory,
  getAllCategories,
  getSingleCategory,
  updateCategory,
  deleteCategory,
  toggleCategoryStatus,
};
