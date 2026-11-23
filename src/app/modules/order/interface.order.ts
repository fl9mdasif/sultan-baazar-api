import { Document, Model, Types } from 'mongoose';

// ── Enums ─────────────────────────────────────────────────────────────────────
export type TPaymentMethod = 'cod';
export type TPaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';
export type TOrderStatus =
    | 'pending'
    | 'confirmed'
    | 'processing'
    | 'shipped'
    | 'delivered'
    | 'cancelled'
    | 'returned';

// ── Sub-interfaces ─────────────────────────────────────────────────────────────
export interface TOrderVariantSnapshot {
    variantId: Types.ObjectId;
    name: string;
    sku: string;
    price: number;
    discountPrice?: number;
}

export interface TOrderItem {
    product: Types.ObjectId;
    variant: TOrderVariantSnapshot;
    quantity: number;
    totalPrice: number;
    isReviewed?: boolean;
}

export interface TShippingAddress {
    fullName: string;
    phone: string;
    address: string;
    city: string;
    district: string;
    postalCode?: string;
    country?: string;
}

export interface TStatusHistoryEntry {
    status: TOrderStatus;
    note?: string;
    changedAt?: Date;
}

export interface TDeliveryZoneSnapshot {
    zoneId: Types.ObjectId;
    name: string;
    shippingCharge: number;
    freeShippingThreshold: number;
}

// ── Main Order Interface ───────────────────────────────────────────────────────
export interface TOrder {
    user: Types.ObjectId;
    orderNumber: string;
    items: TOrderItem[];
    shippingAddress: TShippingAddress;
    paymentMethod: TPaymentMethod;
    paymentStatus?: TPaymentStatus;
    subtotal: number;
    shippingCharge?: number;
    deliveryZone?: TDeliveryZoneSnapshot;
    discount?: number;
    promotion?: { promotionId: Types.ObjectId; code: string; name: string; type: 'percentage' | 'fixed'; value: number };
    totalAmount: number;
    orderStatus?: TOrderStatus;
    statusHistory: TStatusHistoryEntry[];
    deliveredAt?: Date;
    cancelledAt?: Date;
    cancelReason?: string;
    returnRequest?: {
        status: 'requested' | 'approved' | 'rejected'; reason: string;
        requestedAt: Date; reviewedAt?: Date; adminNote?: string;
    };
    note?: string;
}

export interface TOrderDocument extends TOrder, Document { }
export interface TOrderModel extends Model<TOrderDocument> { }
