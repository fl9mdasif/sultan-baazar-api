export type TDeliveryZone = {
  name: string;
  districts: string[];
  shippingCharge: number;
  freeShippingThreshold?: number;
  isActive?: boolean;
};
