import httpStatus from 'http-status';
import { ClientSession } from 'mongoose';
import AppError from '../../errors/AppErrors';
import { Order } from '../order/model.order';
import { Promotion } from './model.promotion';

type PromotionPayload = { code: string; name: string; type: 'percentage' | 'fixed'; value: number; maxDiscount?: number; minimumSubtotal?: number; usageLimit?: number; perUserLimit?: number; startsAt?: Date; expiresAt?: Date; isActive?: boolean };

const assertPromotionRules = (payload: Partial<PromotionPayload>) => {
  if (payload.type === 'percentage' && payload.value != null && payload.value > 100) throw new AppError(httpStatus.BAD_REQUEST, 'Percentage cannot exceed 100', 'Invalid promotion value');
  if (payload.startsAt && payload.expiresAt && payload.expiresAt <= payload.startsAt) throw new AppError(httpStatus.BAD_REQUEST, 'Expiry must be after the start date', 'Invalid promotion dates');
};
const create = async (payload: PromotionPayload) => { assertPromotionRules(payload); return Promotion.create({ ...payload, code: payload.code.toUpperCase() }); };
const list = async () => Promotion.find().sort({ createdAt: -1 });
const update = async (id: string, payload: Partial<PromotionPayload>) => {
  const current = await Promotion.findById(id);
  if (!current) throw new AppError(httpStatus.NOT_FOUND, 'Promotion not found', 'Promotion not found');
  assertPromotionRules({ type: payload.type ?? current.type, value: payload.value ?? current.value, startsAt: payload.startsAt ?? current.startsAt ?? undefined, expiresAt: payload.expiresAt ?? current.expiresAt ?? undefined });
  const promotion = await Promotion.findByIdAndUpdate(id, payload.code ? { ...payload, code: payload.code.toUpperCase() } : payload, { new: true, runValidators: true });
  if (!promotion) throw new AppError(httpStatus.NOT_FOUND, 'Promotion not found', 'Promotion not found');
  return promotion;
};
const remove = async (id: string) => {
  const promotion = await Promotion.findByIdAndDelete(id);
  if (!promotion) throw new AppError(httpStatus.NOT_FOUND, 'Promotion not found', 'Promotion not found');
  return promotion;
};

export const resolvePromotion = async (code: string, subtotal: number, userId?: string, session?: ClientSession, consume = false) => {
  const now = new Date();
  const query = Promotion.findOne({ code: code.trim().toUpperCase(), isActive: true, $and: [{ $or: [{ startsAt: { $exists: false } }, { startsAt: { $lte: now } }] }, { $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gte: now } }] }] });
  if (session) query.session(session);
  const promotion = await query;
  if (!promotion) throw new AppError(httpStatus.BAD_REQUEST, 'Coupon not found or has expired', 'Invalid coupon');
  if (subtotal < promotion.minimumSubtotal) throw new AppError(httpStatus.BAD_REQUEST, `Minimum subtotal is ${promotion.minimumSubtotal}`, 'Coupon is not eligible');
  if (promotion.usageLimit && promotion.usedCount >= promotion.usageLimit) throw new AppError(httpStatus.BAD_REQUEST, 'Coupon usage limit has been reached', 'Coupon unavailable');
  const priorUsage = userId ? await Order.countDocuments({ user: userId, 'promotion.code': promotion.code }).session(session ?? null) : 0;
  if (priorUsage >= promotion.perUserLimit) throw new AppError(httpStatus.BAD_REQUEST, 'You have already used this coupon', 'Coupon limit reached');
  let discount = promotion.type === 'percentage' ? subtotal * promotion.value / 100 : promotion.value;
  if (promotion.maxDiscount != null) discount = Math.min(discount, promotion.maxDiscount);
  discount = Math.min(subtotal, Math.round(discount * 100) / 100);
  if (consume) {
    const consumed = await Promotion.findOneAndUpdate({ _id: promotion._id, ...(promotion.usageLimit ? { usedCount: { $lt: promotion.usageLimit } } : {}) }, { $inc: { usedCount: 1 } }, { new: true, session });
    if (!consumed) throw new AppError(httpStatus.CONFLICT, 'Coupon usage limit has been reached', 'Coupon unavailable');
  }
  return { discount, promotion: { promotionId: promotion._id, code: promotion.code, name: promotion.name, type: promotion.type, value: promotion.value } };
};

export const promotionServices = { create, list, update, remove, resolvePromotion };
