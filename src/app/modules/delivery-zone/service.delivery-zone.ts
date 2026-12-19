import httpStatus from 'http-status';
import { ClientSession } from 'mongoose';
import config from '../../config';
import AppError from '../../errors/AppErrors';
import { TDeliveryZone } from './interface.delivery-zone';
import { DeliveryZone } from './model.delivery-zone';

const normalizeDistricts = (districts: string[]) => [...new Set(districts.map((district) => district.trim()).filter(Boolean))];
const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const assertDistrictsAvailable = async (districts: string[], excludeId?: string) => {
  const existing = await DeliveryZone.findOne({
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    districts: { $in: districts.map((district) => new RegExp(`^${escapeRegex(district)}$`, 'i')) },
  });
  if (existing) throw new AppError(httpStatus.CONFLICT, `District '${existing.districts.find((district) => districts.some((candidate) => candidate.toLowerCase() === district.toLowerCase()))}' is already assigned to ${existing.name}`, 'Duplicate delivery district');
};

const createDeliveryZone = async (payload: TDeliveryZone) => {
  const districts = normalizeDistricts(payload.districts);
  await assertDistrictsAvailable(districts);
  return DeliveryZone.create({ ...payload, name: payload.name.trim(), districts });
};

const getDeliveryZones = async (includeInactive = false) =>
  DeliveryZone.find(includeInactive ? {} : { isActive: true }).sort({ name: 1 });

const updateDeliveryZone = async (id: string, payload: Partial<TDeliveryZone>) => {
  const update = { ...payload };
  if (payload.districts) {
    update.districts = normalizeDistricts(payload.districts);
    await assertDistrictsAvailable(update.districts, id);
  }
  if (payload.name) update.name = payload.name.trim();
  const zone = await DeliveryZone.findByIdAndUpdate(id, update, { new: true, runValidators: true });
  if (!zone) throw new AppError(httpStatus.NOT_FOUND, 'Delivery zone not found', 'Delivery zone not found');
  return zone;
};

const deleteDeliveryZone = async (id: string) => {
  const zone = await DeliveryZone.findByIdAndDelete(id);
  if (!zone) throw new AppError(httpStatus.NOT_FOUND, 'Delivery zone not found', 'Delivery zone not found');
  return zone;
};

// The district must always be deliverable. The charge is waived when every item in the order is a
// free-delivery product, or when the subtotal reaches the free-shipping threshold.
export const getShippingRuleForDistrict = async (district: string, subtotal: number, session?: ClientSession, allItemsFreeDelivery = false) => {
  const activeZoneCount = await DeliveryZone.countDocuments({ isActive: true }).session(session ?? null);
  const query = DeliveryZone.findOne({ isActive: true, districts: new RegExp(`^${escapeRegex(district.trim())}$`, 'i') });
  if (session) query.session(session);
  const zone = await query;

  if (!zone && activeZoneCount > 0) {
    throw new AppError(httpStatus.BAD_REQUEST, 'Delivery is not available for the selected district', 'Unsupported delivery district');
  }

  const shippingCharge = zone?.shippingCharge ?? config.shipping_charge;
  const freeShippingThreshold = zone?.freeShippingThreshold ?? config.free_shipping_threshold;
  return {
    shippingCharge: allItemsFreeDelivery || subtotal >= freeShippingThreshold ? 0 : shippingCharge,
    deliveryZone: zone ? { zoneId: zone._id, name: zone.name, shippingCharge, freeShippingThreshold } : undefined,
  };
};

export const deliveryZoneServices = { createDeliveryZone, getDeliveryZones, updateDeliveryZone, deleteDeliveryZone };
