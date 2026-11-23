import httpStatus from 'http-status';
import catchAsync from '../../utils/catchAsync';
import { response } from '../../utils/sendResponse';
import { categoryServices } from './service.category';
import { activityLogServices } from '../activity-log/service.activity-log';

// Create category
const createCategory = catchAsync(async (req, res) => {
    const result = await categoryServices.createCategory(req.body);
    void activityLogServices.record({ actor: req.user._id, action: 'category.create', entityType: 'Category', entityId: result._id.toString(), metadata: { name: result.name } }).catch(() => undefined);

    response.createSendResponse(res, {
        statusCode: httpStatus.CREATED,
        success: true,
        message: 'Category created successfully',
        data: result,
    });
});

// Get all categories
const getAllCategories = catchAsync(async (req, res) => {
    const result = await categoryServices.getAllCategories(req.query);

    response.createSendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: 'Categories retrieved successfully',
        data: result,
    });
});

const getAllCategoriesForAdmin = catchAsync(async (req, res) => {
    const result = await categoryServices.getAllCategories(req.query, true);
    response.createSendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Categories retrieved successfully', data: result });
});

// Get single category by id or slug
const getSingleCategory = catchAsync(async (req, res) => {
    const { categoryId } = req.params;
    const result = await categoryServices.getSingleCategory(categoryId);

    response.createSendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: 'Category retrieved successfully',
        data: result,
    });
});

const getSingleCategoryForAdmin = catchAsync(async (req, res) => {
    const result = await categoryServices.getSingleCategory(req.params.categoryId, true);
    response.createSendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Category retrieved successfully', data: result });
});

// Update category
const updateCategory = catchAsync(async (req, res) => {
    const { categoryId } = req.params;
    const result = await categoryServices.updateCategory(categoryId, req.body);
    void activityLogServices.record({ actor: req.user._id, action: 'category.update', entityType: 'Category', entityId: categoryId }).catch(() => undefined);

    response.createSendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: 'Category updated successfully',
        data: result,
    });
});

// Delete category
const deleteCategory = catchAsync(async (req, res) => {
    const { categoryId } = req.params;
    const result = await categoryServices.deleteCategory(categoryId);
    void activityLogServices.record({ actor: req.user._id, action: 'category.delete', entityType: 'Category', entityId: categoryId }).catch(() => undefined);

    response.createSendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: 'Category deleted successfully',
        data: result,
    });
});

// Toggle active status
const toggleCategoryStatus = catchAsync(async (req, res) => {
    const { categoryId } = req.params;
    const result = await categoryServices.toggleCategoryStatus(categoryId);
    void activityLogServices.record({ actor: req.user._id, action: 'category.toggle-status', entityType: 'Category', entityId: categoryId, metadata: { isActive: result.isActive } }).catch(() => undefined);

    response.createSendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: `Category is now ${result.isActive ? 'active' : 'inactive'}`,
        data: result,
    });
});

export const categoryControllers = {
    createCategory,
    getAllCategories,
    getAllCategoriesForAdmin,
    getSingleCategory,
    getSingleCategoryForAdmin,
    updateCategory,
    deleteCategory,
    toggleCategoryStatus,
};
