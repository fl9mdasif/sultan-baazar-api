import httpStatus from 'http-status';
import catchAsync from '../../utils/catchAsync';
import { response } from '../../utils/sendResponse';
import { activityLogServices } from './service.activity-log';

const list = catchAsync(async (req, res) => {
  const result = await activityLogServices.list(Number(req.query.page) || 1, Number(req.query.limit) || 30);
  response.getSendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Activity logs retrieved successfully', data: result.data, meta: result.meta });
});
export const activityLogControllers = { list };
