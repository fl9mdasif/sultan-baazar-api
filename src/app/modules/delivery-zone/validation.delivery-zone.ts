import { z } from 'zod';

const districtSchema = z.string().trim().min(1).max(100);

const deliveryZoneSchema = z.object({
  name: z.string().trim().min(1).max(100),
  districts: z.array(districtSchema).min(1).max(64),
  shippingCharge: z.number().min(0),
  freeShippingThreshold: z.number().min(0).optional(),
  isActive: z.boolean().optional(),
});

export const deliveryZoneValidations = {
  createDeliveryZoneValidationSchema: z.object({ body: deliveryZoneSchema }),
  updateDeliveryZoneValidationSchema: z.object({ body: deliveryZoneSchema.partial().refine((value) => Object.keys(value).length > 0, 'At least one field is required') }),
};
