import httpStatus from 'http-status';
import { escapeRegex } from '../../utils/escapeRegex';
import mongoose, { ClientSession } from 'mongoose';
import AppError from '../../errors/AppErrors';
import config from '../../config';
import { sendEmail } from '../../utils/sendEmail';
import { sendPurchaseEvent } from '../../utils/metaCapi';
import bcrypt from 'bcrypt';
import { generatePassword } from '../../utils/generatePassword';
import { User } from '../auth/model.auth';
import { createCustomerOrderConfirmationEmail, createUserOrderShippedEmail } from '../../helpers/emailTemplate';
import { Cart } from '../cart/model.cart';
import { Product } from '../product/model.product';
import { userServices } from '../user/service.user';
import { getShippingRuleForDistrict } from '../delivery-zone/service.delivery-zone';
import { resolvePromotion } from '../promotion/service.promotion';
import { TOrder, TOrderStatus, TPaymentStatus } from './interface.order';
import { Order } from './model.order';
import { generateOrderNumber } from './utils.order';

type OrderRequestItem = { productId: string; variantId: string; quantity: number };
type PlaceOrderPayload = {
  items: OrderRequestItem[];
  shippingAddress: TOrder['shippingAddress'];
  paymentMethod: 'cod';
  note?: string;
  couponCode?: string;
  tracking?: { fbp?: string; fbc?: string; eventSourceUrl?: string };
};
type RequestContext = { clientIp?: string; userAgent?: string };

const ALLOWED_STATUS_TRANSITIONS: Record<TOrderStatus, TOrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped'],
  shipped: ['delivered'],
  delivered: ['returned'],
  cancelled: [],
  returned: [],
};

const consolidateItems = (items: OrderRequestItem[]) => {
  const consolidated = new Map<string, OrderRequestItem>();
  for (const item of items) {
    const key = `${item.productId}:${item.variantId}`;
    const existing = consolidated.get(key);
    consolidated.set(key, existing ? { ...item, quantity: existing.quantity + item.quantity } : item);
  }
  return [...consolidated.values()];
};

const ensureAllowedTransition = (current: TOrderStatus, next: TOrderStatus) => {
  if (!ALLOWED_STATUS_TRANSITIONS[current].includes(next)) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      `Cannot change order status from '${current}' to '${next}'`,
      'Invalid order status transition',
    );
  }
};

type StockRestorableOrder = {
  items: Iterable<{
    product: unknown;
    variant?: { variantId?: unknown } | null;
    quantity: number;
  }>;
};

const restoreOrderStock = async (order: StockRestorableOrder, session: ClientSession) => {
  for (const item of order.items) {
    if (!item.variant?.variantId) {
      throw new AppError(httpStatus.CONFLICT, 'Order item is missing its variant snapshot', 'Stock restore failed');
    }
    const updated = await Product.findOneAndUpdate(
      { _id: item.product, 'variants._id': item.variant.variantId },
      { $inc: { 'variants.$.stock': item.quantity } },
      { session, new: true },
    );
    if (!updated) throw new AppError(httpStatus.CONFLICT, 'Product variant is unavailable for stock restoration', 'Stock restore failed');
  }
};

const isPlaceholderEmail = (email?: string | null) => !email || email.endsWith('@guest.invalid');

// Emails the order details to the customer. A guest with a real email, whose account was
// created for this checkout, also receives a one-time password in the same email: it is
// generated here, only its hash is stored, and the plaintext is never logged or kept.
const sendOrderConfirmation = async (orderId: string, userId: string) => {
  const user = await User.findById(userId).lean();
  if (!user) return;
  const recipient = !isPlaceholderEmail(user.email) ? user.email : user.notifyEmail;
  if (isPlaceholderEmail(recipient)) return;

  const populatedOrder = await Order.findById(orderId).populate('items.product', 'name thumbnail');
  if (!populatedOrder) return;

  let password: string | undefined;
  let previousHash: string | undefined;
  if (user.isGuest && !isPlaceholderEmail(user.email)) {
    const candidate = generatePassword();
    const hashed = await bcrypt.hash(candidate, Number(config.bcrypt_salt_round));
    // Atomic claim: only the first order of this guest gets to issue the password.
    const claimed = await User.findOneAndUpdate({ _id: userId, isGuest: true }, { password: hashed, isGuest: false });
    if (claimed) {
      password = candidate;
      previousHash = claimed.password;
    }
  }

  const result = await sendEmail(
    recipient as string,
    `আপনার অর্ডার #${populatedOrder.orderNumber} নিশ্চিত হয়েছে`,
    createCustomerOrderConfirmationEmail(populatedOrder, {
      siteUrl: config.client_url,
      loginEmail: password ? user.email : undefined,
      password,
      hasExistingAccount: isPlaceholderEmail(user.email) && !!user.notifyEmail,
    }),
  );

  // If the email could not be delivered, nobody learned the new password: give the account
  // back its previous (unknown) one and mark it as a guest again so the next order retries.
  if (password && previousHash && result?.delivered !== true) {
    await User.updateOne({ _id: userId }, { password: previousHash, isGuest: true });
  }
};

const placeOrder = async (userId: string, payload: PlaceOrderPayload, context: RequestContext = {}) => {
  const session = await mongoose.startSession();
  let createdOrder: Awaited<ReturnType<typeof Order.create>>[number] | undefined;
  const items = consolidateItems(payload.items);

  try {
    await session.withTransaction(async () => {
      let subtotal = 0;
      let allItemsFreeDelivery = items.length > 0;
      const orderItems: TOrder['items'] = [];

      for (const item of items) {
        const product = await Product.findById(item.productId).session(session);
        if (!product) throw new AppError(httpStatus.NOT_FOUND, `Product not found: ${item.productId}`, 'Product not found');

        const variant = product.variants.id(item.variantId);
        if (!variant) throw new AppError(httpStatus.NOT_FOUND, 'Variant not found', 'Variant not found');

        const reservedProduct = await Product.findOneAndUpdate(
          {
            _id: item.productId,
            variants: {
              $elemMatch: {
                _id: item.variantId,
                isAvailable: true,
                stock: { $gte: item.quantity },
              },
            },
          },
          { $inc: { 'variants.$.stock': -item.quantity } },
          { session, new: true },
        );

        if (!reservedProduct) {
          throw new AppError(httpStatus.BAD_REQUEST, `Insufficient stock for ${product.name} - ${variant.name}`, 'Insufficient stock');
        }

        if (!product.freeDelivery) allItemsFreeDelivery = false;
        const price = variant.discountPrice ?? variant.price;
        const totalPrice = price * item.quantity;
        subtotal += totalPrice;
        orderItems.push({
          product: product._id,
          variant: {
            variantId: variant._id,
            name: variant.name,
            sku: variant.sku,
            price: variant.price,
            discountPrice: variant.discountPrice ?? undefined,
          },
          quantity: item.quantity,
          totalPrice,
        });
      }

      const { shippingCharge, deliveryZone } = await getShippingRuleForDistrict(payload.shippingAddress.district, subtotal, session, allItemsFreeDelivery);
      const promotionResult = payload.couponCode ? await resolvePromotion(payload.couponCode, subtotal, userId, session, true) : undefined;
      const discount = promotionResult?.discount ?? 0;
      const totalAmount = subtotal - discount + shippingCharge;
      const [order] = await Order.create([{
        user: userId,
        orderNumber: generateOrderNumber(),
        items: orderItems,
        shippingAddress: payload.shippingAddress,
        paymentMethod: 'cod',
        subtotal,
        shippingCharge,
        deliveryZone,
        discount,
        promotion: promotionResult?.promotion,
        totalAmount,
        note: payload.note,
        statusHistory: [{ status: 'pending', note: 'Order placed' }],
      }], { session });
      createdOrder = order;

      await Cart.findOneAndUpdate({ user: userId }, { items: [] }, { session });
    });
  } finally {
    await session.endSession();
  }

  if (!createdOrder) throw new AppError(httpStatus.INTERNAL_SERVER_ERROR, 'Order could not be created', 'Order creation failed');

  // Address saving and notifications happen only after a successful transaction.
  void userServices.autoSaveAddressFromOrder(userId, payload.shippingAddress);
  // The confirmation goes to the customer only. Like the Meta call below, we wait for it
  // for at most 3 seconds so a frozen serverless process cannot drop it, and it can never
  // throw or stall the order.
  const confirmationDispatch = sendOrderConfirmation(String(createdOrder._id), userId).catch(() => undefined);
  await Promise.race([confirmationDispatch, new Promise((resolve) => setTimeout(resolve, 3000))]);

  // Meta Conversions API, after the transaction has committed. The value is the
  // server-calculated total, never a client supplied one. On serverless hosting the
  // process can be frozen right after the response is sent, so a pure fire-and-forget
  // call may never finish. We wait for it, but never longer than 3 seconds, and it
  // can never throw, so a slow or failing Meta API cannot fail or stall the order.
  const placed = createdOrder;
  const metaDispatch = (async () => {
    const buyer = await Order.findById(placed._id).populate('user', 'email').lean();
    const buyerEmail = (buyer?.user as unknown as { email?: string } | undefined)?.email;
    await sendPurchaseEvent({
      eventId: String(placed._id),
      value: placed.totalAmount,
      contentIds: [...new Set(placed.items.map((item) => String(item.product)))],
      numItems: placed.items.reduce((sum, item) => sum + item.quantity, 0),
      phone: payload.shippingAddress.phone,
      email: buyerEmail,
      fullName: payload.shippingAddress.fullName,
      clientIp: context.clientIp,
      userAgent: context.userAgent,
      fbp: payload.tracking?.fbp,
      fbc: payload.tracking?.fbc,
      eventSourceUrl: payload.tracking?.eventSourceUrl,
    });
  })().catch(() => undefined);
  await Promise.race([metaDispatch, new Promise((resolve) => setTimeout(resolve, 3000))]);

  return createdOrder;
};

const getMyOrders = async (userId: string) =>
  Order.find({ user: userId }).populate('items.product', 'name thumbnail slug').sort({ createdAt: -1 });

const getOrderById = async (orderId: string, requesterId: string, requesterRole: string) => {
  const order = await Order.findById(orderId)
    .populate('user', 'username email contactNumber')
    .populate('items.product', 'name thumbnail slug');
  if (!order) throw new AppError(httpStatus.NOT_FOUND, 'Order not found', 'Order not found');

  if ((order.user as unknown as { _id: mongoose.Types.ObjectId })._id.toString() !== requesterId && requesterRole !== 'admin' && requesterRole !== 'superAdmin') {
    throw new AppError(httpStatus.FORBIDDEN, 'Forbidden', 'Access denied');
  }
  return order;
};

const getAllOrders = async (query: Record<string, unknown>) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const filter: Record<string, unknown> = {};
  if (query.status) filter.orderStatus = query.status;
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
  if (query.search && typeof query.search === 'string') {
    const search = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 100);
    filter.$or = [
      { orderNumber: { $regex: escapeRegex(String(search).slice(0, 100)), $options: 'i' } },
      { 'shippingAddress.fullName': { $regex: escapeRegex(String(search).slice(0, 100)), $options: 'i' } },
      { 'shippingAddress.phone': { $regex: escapeRegex(String(search).slice(0, 100)), $options: 'i' } },
    ];
  }

  const [orders, total] = await Promise.all([
    Order.find(filter).populate('user', 'username email contactNumber').populate('items.product', 'name thumbnail slug').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Order.countDocuments(filter),
  ]);
  return { data: orders, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
};

const updateOrderStatus = async (orderId: string, status: TOrderStatus, note?: string) => {
  const session = await mongoose.startSession();
  let updatedOrder: Awaited<ReturnType<typeof Order.findById>> = null;
  let shippedOrderNumber = '';
  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(orderId).session(session);
      if (!order) throw new AppError(httpStatus.NOT_FOUND, 'Order not found', 'Order not found');
      ensureAllowedTransition(order.orderStatus as TOrderStatus, status);

      if (status === 'cancelled') await restoreOrderStock(order, session);
      if (status === 'returned') {
        if (order.returnRequest?.status !== 'requested') throw new AppError(httpStatus.BAD_REQUEST, 'A pending return request is required', 'Return request unavailable');
        await restoreOrderStock(order, session);
        order.returnRequest.status = 'approved'; order.returnRequest.reviewedAt = new Date(); order.returnRequest.adminNote = note;
        if (order.paymentStatus === 'paid') order.paymentStatus = 'refunded';
      }
      order.orderStatus = status;
      order.statusHistory.push({ status, note, changedAt: new Date() });
      if (status === 'delivered') order.deliveredAt = new Date();
      if (status === 'cancelled') {
        order.cancelledAt = new Date();
        order.cancelReason = note;
      }
      await order.save({ session });
      updatedOrder = order;
      shippedOrderNumber = order.orderNumber;
    });
  } finally {
    await session.endSession();
  }

  if (!updatedOrder) throw new AppError(httpStatus.INTERNAL_SERVER_ERROR, 'Order could not be updated', 'Order update failed');
  if (status === 'shipped') {
    void (async () => {
      const populatedOrder = await Order.findById(orderId).populate('user', 'username email').populate('items.product', 'name thumbnail');
      const user = populatedOrder?.user as unknown as { email?: string };
      if (populatedOrder && user?.email && !user.email.endsWith('@guest.invalid')) {
        await sendEmail(user.email, `Your Order #${shippedOrderNumber} has been Shipped!`, createUserOrderShippedEmail(populatedOrder));
      }
    })().catch(() => undefined);
  }
  return updatedOrder;
};

const updatePaymentStatus = async (orderId: string, paymentStatus: TPaymentStatus) => {
  const order = await Order.findById(orderId);
  if (!order) throw new AppError(httpStatus.NOT_FOUND, 'Order not found', 'Order not found');
  order.paymentStatus = paymentStatus;
  await order.save();
  return order;
};

const cancelOrder = async (orderId: string, userId: string, reason?: string) => {
  const session = await mongoose.startSession();
  let cancelledOrder: Awaited<ReturnType<typeof Order.findOne>> = null;
  try {
    await session.withTransaction(async () => {
      const order = await Order.findOne({ _id: orderId, user: userId }).session(session);
      if (!order) throw new AppError(httpStatus.NOT_FOUND, 'Order not found', 'Order not found');
      ensureAllowedTransition(order.orderStatus as TOrderStatus, 'cancelled');
      await restoreOrderStock(order, session);
      order.orderStatus = 'cancelled';
      order.cancelledAt = new Date();
      order.cancelReason = reason;
      order.statusHistory.push({ status: 'cancelled', note: reason ?? 'Cancelled by customer', changedAt: new Date() });
      await order.save({ session });
      cancelledOrder = order;
    });
  } finally {
    await session.endSession();
  }
  if (!cancelledOrder) throw new AppError(httpStatus.INTERNAL_SERVER_ERROR, 'Order could not be cancelled', 'Order cancellation failed');
  return cancelledOrder;
};

const requestReturn = async (orderId: string, userId: string, reason: string) => {
  const order = await Order.findOne({ _id: orderId, user: userId });
  if (!order) throw new AppError(httpStatus.NOT_FOUND, 'Order not found', 'Order not found');
  if (order.orderStatus !== 'delivered' || !order.deliveredAt) throw new AppError(httpStatus.BAD_REQUEST, 'Only delivered orders can be returned', 'Return unavailable');
  if (Date.now() - order.deliveredAt.getTime() > 7 * 24 * 60 * 60 * 1000) throw new AppError(httpStatus.BAD_REQUEST, 'The 7-day return window has ended', 'Return window ended');
  if (order.returnRequest?.status === 'requested' || order.returnRequest?.status === 'approved') throw new AppError(httpStatus.CONFLICT, 'A return request already exists', 'Duplicate return request');
  order.returnRequest = { status: 'requested', reason, requestedAt: new Date() };
  await order.save();
  return order;
};

const reviewReturn = async (orderId: string, action: 'approve' | 'reject', note?: string) => {
  const session = await mongoose.startSession();
  let reviewed: Awaited<ReturnType<typeof Order.findById>> = null;
  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(orderId).session(session);
      if (!order) throw new AppError(httpStatus.NOT_FOUND, 'Order not found', 'Order not found');
      if (order.returnRequest?.status !== 'requested') throw new AppError(httpStatus.BAD_REQUEST, 'No pending return request exists', 'Return request unavailable');
      order.returnRequest.status = action === 'approve' ? 'approved' : 'rejected';
      order.returnRequest.reviewedAt = new Date(); order.returnRequest.adminNote = note;
      if (action === 'approve') {
        await restoreOrderStock(order, session);
        order.orderStatus = 'returned';
        if (order.paymentStatus === 'paid') order.paymentStatus = 'refunded';
        order.statusHistory.push({ status: 'returned', note: note ?? 'Return approved', changedAt: new Date() });
      }
      await order.save({ session }); reviewed = order;
    });
  } finally { await session.endSession(); }
  if (!reviewed) throw new AppError(httpStatus.INTERNAL_SERVER_ERROR, 'Return could not be reviewed', 'Return review failed');
  return reviewed;
};

const getSalesAnalytics = async (period: 'daily' | 'monthly' | 'yearly', from?: string, to?: string) => {
  const format = period === 'yearly' ? '%Y' : period === 'daily' ? '%Y-%m-%d' : '%Y-%m';
  const deliveredFilter: Record<string, unknown> = { orderStatus: 'delivered', deliveredAt: { $exists: true } };
  if (from || to) deliveredFilter.deliveredAt = { $exists: true, ...(from ? { $gte: new Date(from) } : {}), ...(to ? { $lte: new Date(to) } : {}) };
  const result = await Order.aggregate([
    { $match: deliveredFilter },
    { $group: { _id: { $dateToString: { format, date: '$deliveredAt' } }, revenue: { $sum: '$totalAmount' }, orders: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);
  return result.map((item) => ({ date: item._id, revenue: item.revenue, orders: item.orders }));
};

const getOrderSummary = async () => {
  const rows = await Order.aggregate([
    { $group: { _id: '$orderStatus', count: { $sum: 1 }, revenue: { $sum: '$totalAmount' } } },
  ]);
  const counts: Record<string, number> = {};
  let total = 0;
  let revenue = 0;
  for (const r of rows) {
    counts[r._id] = r.count;
    total += r.count;
    if (r._id === 'delivered') revenue = r.revenue;
  }
  return { total, counts, revenue };
};

export const orderServices = {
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
