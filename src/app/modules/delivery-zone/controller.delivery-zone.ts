import httpStatus from 'http-status';
import catchAsync from '../../utils/catchAsync';
import { response } from '../../utils/sendResponse';
import { deliveryZoneServices } from './service.delivery-zone';

const createDeliveryZone = catchAsync(async (req, res) => {
  const data = await deliveryZoneServices.createDeliveryZone(req.body);
  response.createSendResponse(res, { statusCode: httpStatus.CREATED, success: true, message: 'Delivery zone created successfully', data });
});
const getDeliveryZones = catchAsync(async (req, res) => {
  const data = await deliveryZoneServices.getDeliveryZones(req.user?.role === 'admin' || req.user?.role === 'superAdmin');
  response.createSendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Delivery zones retrieved successfully', data });
});
const updateDeliveryZone = catchAsync(async (req, res) => {
  const data = await deliveryZoneServices.updateDeliveryZone(req.params.zoneId, req.body);
  response.createSendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Delivery zone updated successfully', data });
});
const deleteDeliveryZone = catchAsync(async (req, res) => {
  const data = await deliveryZoneServices.deleteDeliveryZone(req.params.zoneId);
  response.createSendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Delivery zone deleted successfully', data });
});

export const deliveryZoneControllers = { createDeliveryZone, getDeliveryZones, updateDeliveryZone, deleteDeliveryZone };
