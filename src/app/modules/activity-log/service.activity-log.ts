import { ActivityLog } from './model.activity-log';

type ActivityInput = { actor: string; action: string; entityType: string; entityId: string; metadata?: Record<string, unknown> };
const record = async (input: ActivityInput) => ActivityLog.create(input);
const list = async (page = 1, limit = 30) => {
  const safePage = Math.max(1, page); const safeLimit = Math.min(100, Math.max(1, limit));
  const [data, total] = await Promise.all([
    ActivityLog.find().populate('actor', 'username email role').sort({ createdAt: -1 }).skip((safePage - 1) * safeLimit).limit(safeLimit),
    ActivityLog.countDocuments(),
  ]);
  return { data, meta: { page: safePage, limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) } };
};
export const activityLogServices = { record, list };
