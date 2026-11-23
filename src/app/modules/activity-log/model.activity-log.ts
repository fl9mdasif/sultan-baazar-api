import { Schema, model } from 'mongoose';

const activityLogSchema = new Schema({
  actor: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  action: { type: String, required: true, immutable: true },
  entityType: { type: String, required: true, immutable: true },
  entityId: { type: String, required: true, immutable: true },
  metadata: { type: Schema.Types.Mixed, immutable: true },
}, { timestamps: { createdAt: true, updatedAt: false } });

activityLogSchema.pre('findOneAndUpdate', () => { throw new Error('Activity logs are immutable'); });
activityLogSchema.pre('updateOne', () => { throw new Error('Activity logs are immutable'); });
activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ actor: 1, createdAt: -1 });

export const ActivityLog = model('ActivityLog', activityLogSchema);
