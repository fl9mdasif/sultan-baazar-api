import { Schema, model } from 'mongoose';

const deliveryZoneSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    districts: { type: [String], required: true, validate: [(value: string[]) => value.length > 0, 'At least one district is required'] },
    shippingCharge: { type: Number, required: true, min: 0 },
    freeShippingThreshold: { type: Number, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

deliveryZoneSchema.index({ isActive: 1, districts: 1 });

export const DeliveryZone = model('DeliveryZone', deliveryZoneSchema);
