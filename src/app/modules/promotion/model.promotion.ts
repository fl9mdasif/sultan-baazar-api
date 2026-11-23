import { Schema, model } from 'mongoose';

const promotionSchema = new Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  name: { type: String, required: true, trim: true },
  type: { type: String, enum: ['percentage', 'fixed'], required: true },
  value: { type: Number, required: true, min: 0 },
  maxDiscount: { type: Number, min: 0 },
  minimumSubtotal: { type: Number, default: 0, min: 0 },
  usageLimit: { type: Number, min: 1 },
  perUserLimit: { type: Number, default: 1, min: 1 },
  usedCount: { type: Number, default: 0, min: 0 },
  startsAt: { type: Date },
  expiresAt: { type: Date },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

promotionSchema.index({ isActive: 1, startsAt: 1, expiresAt: 1 });
export const Promotion = model('Promotion', promotionSchema);
