import httpStatus from 'http-status';
import catchAsync from '../../utils/catchAsync';
import { response } from '../../utils/sendResponse';
import { orderServices } from './service.order'; 
import { activityLogServices } from '../activity-log/service.activity-log';

// POST /api/orders  — logged-in user places an order
const placeOrder = catchAsync(async (req, res) => {
    const userId = req.user._id;
    // The app runs behind a proxy: prefer the first x-forwarded-for hop, then req.ip.
    const forwarded = req.headers['x-forwarded-for'];
    const forwardedIp = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim();
    const result = await orderServices.placeOrder(userId, req.body, {
        clientIp: forwardedIp || req.ip,
        userAgent: req.headers['user-agent'],
    });

    response.createSendResponse(res, {
        statusCode: httpStatus.CREATED,
        success: true,
        message: 'Order placed successfully',
        data: result,
    });
});

// GET /api/orders/my-orders  — logged-in user's own orders
const getMyOrders = catchAsync(async (req, res) => {
    const result = await orderServices.getMyOrders(req.user._id);

    response.createSendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: 'Orders retrieved successfully',
        data: result,
    });
});

// GET /api/orders/:orderId  — single order (owner or admin)
const getOrderById = catchAsync(async (req, res) => {
    const result = await orderServices.getOrderById(
        req.params.orderId,
        req.user._id,
        req.user.role,
    );

    response.createSendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: 'Order retrieved successfully',
        data: result,
    });
});

// GET /api/orders  — admin: all orders with optional filters & pagination
const getAllOrders = catchAsync(async (req, res) => {
    const result = await orderServices.getAllOrders(req.query);

    response.getSendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: 'Orders retrieved successfully',
        data: result.data,
        meta: result.meta,
    });
});

// PATCH /api/orders/:orderId/status  — admin updates lifecycle status
const updateOrderStatus = catchAsync(async (req, res) => {
    const { status, note } = req.body;
    const result = await orderServices.updateOrderStatus(req.params.orderId, status, note);
    void activityLogServices.record({ actor: req.user._id, action: `order.status.${status}`, entityType: 'Order', entityId: req.params.orderId, metadata: { note } }).catch(() => undefined);

    response.createSendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: 'Order status updated successfully',
        data: result,
    });
});

// PATCH /api/orders/:orderId/payment-status  — admin updates payment status
const updatePaymentStatus = catchAsync(async (req, res) => {
    const { paymentStatus } = req.body;
    const result = await orderServices.updatePaymentStatus(
        req.params.orderId,
        paymentStatus,
    );
    void activityLogServices.record({ actor: req.user._id, action: `order.payment.${paymentStatus}`, entityType: 'Order', entityId: req.params.orderId }).catch(() => undefined);

    response.createSendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: 'Payment status updated successfully',
        data: result,
    });
});

// PATCH /api/orders/:orderId/cancel  — logged-in user cancels their own order
const cancelOrder = catchAsync(async (req, res) => {
    const { reason } = req.body;

    const result = await orderServices.cancelOrder(req.params.orderId, req.user._id, reason);


    response.createSendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: 'Order cancelled successfully',
        data: result,
    });
});
const requestReturn = catchAsync(async (req, res) => {
    const result = await orderServices.requestReturn(req.params.orderId, req.user._id, req.body.reason);
    response.createSendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Return requested successfully', data: result });
});
const reviewReturn = catchAsync(async (req, res) => {
    const result = await orderServices.reviewReturn(req.params.orderId, req.body.action, req.body.note);
    void activityLogServices.record({ actor: req.user._id, action: `order.return.${req.body.action}`, entityType: 'Order', entityId: req.params.orderId, metadata: { note: req.body.note } }).catch(() => undefined);
    response.createSendResponse(res, { statusCode: httpStatus.OK, success: true, message: `Return ${req.body.action}d successfully`, data: result });
});

// GET /api/orders/analytics/sales — admin gets sales chart data
const getSalesAnalytics = catchAsync(async (req, res) => {
    const period = (req.query.period as 'daily' | 'monthly' | 'yearly') || 'monthly';
    const result = await orderServices.getSalesAnalytics(period, typeof req.query.from === 'string' ? req.query.from : undefined, typeof req.query.to === 'string' ? req.query.to : undefined);

    response.createSendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: 'Sales analytics retrieved successfully',
        data: result,
    });
});

const getOrderSummary = catchAsync(async (_req, res) => {
    const result = await orderServices.getOrderSummary();
    response.createSendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: 'Order summary retrieved successfully',
        data: result,
    });
});

export const orderControllers = {
    getOrderSummary,
    placeOrder,
    getMyOrders,
    getOrderById,
    getAllOrders,
    updateOrderStatus,
    updatePaymentStatus,
    cancelOrder,
    requestReturn,
    reviewReturn,
    getSalesAnalytics,
};
