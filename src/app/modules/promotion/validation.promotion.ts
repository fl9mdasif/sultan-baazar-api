import { z } from 'zod';

const fields = z.object({
  code: z.string().trim().min(2).max(32).transform((value) => value.toUpperCase()),
  name: z.string().trim().min(1).max(100),
  type: z.enum(['percentage', 'fixed']),
  value: z.number().positive(),
  maxDiscount: z.number().nonnegative().optional(),
  minimumSubtotal: z.number().nonnegative().optional(),
  usageLimit: z.number().int().positive().optional(),
  perUserLimit: z.number().int().positive().optional(),
  startsAt: z.coerce.date().optional(),
  expiresAt: z.coerce.date().optional(),
  isActive: z.boolean().optional(),
});

export const promotionValidations = {
  create: z.object({ body: fields.refine((value) => value.type !== 'percentage' || value.value <= 100, 'Percentage cannot exceed 100') }),
  update: z.object({ body: fields.partial().refine((value) => Object.keys(value).length > 0, 'At least one field is required') }),
  validate: z.object({ body: z.object({ code: z.string().trim().min(1), subtotal: z.number().nonnegative() }) }),
};
