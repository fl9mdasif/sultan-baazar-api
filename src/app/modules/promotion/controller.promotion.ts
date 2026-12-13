import httpStatus from 'http-status';
import catchAsync from '../../utils/catchAsync';
import { response } from '../../utils/sendResponse';
import { promotionServices } from './service.promotion';

const create = catchAsync(async (req, res) => response.createSendResponse(res, { statusCode: httpStatus.CREATED, success: true, message: 'Promotion created', data: await promotionServices.create(req.body) }));
const list = catchAsync(async (_req, res) => response.createSendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Promotions retrieved', data: await promotionServices.list() }));
const update = catchAsync(async (req, res) => response.createSendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Promotion updated', data: await promotionServices.update(req.params.promotionId, req.body) }));
const remove = catchAsync(async (req, res) => response.createSendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Promotion deleted', data: await promotionServices.remove(req.params.promotionId) }));
const validate = catchAsync(async (req, res) => response.createSendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Coupon applied', data: await promotionServices.resolvePromotion(req.body.code, req.body.subtotal, req.user._id) }));
const preview = catchAsync(async (req, res) => response.createSendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Coupon applied', data: await promotionServices.resolvePromotion(req.body.code, req.body.subtotal) }));
export const promotionControllers = { create, list, update, remove, validate, preview };
