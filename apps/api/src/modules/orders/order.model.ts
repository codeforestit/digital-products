import { Schema, model, type Document, type Types } from "mongoose";
import type {
  Locale,
  OrderStatus,
  PaymentMethod,
  PaymentMode,
  PaymentStatus,
} from "@digital-product/shared";

export interface IOrderItem {
  productId: Types.ObjectId;
  title: string;
  originalPrice: number;
  price: number;
  isDiscounted: boolean;
  isBundle: boolean;
}

export interface IOrderTrackingMeta {
  sessionId?: string;
  fbp?: string;
  fbc?: string;
  clientIp?: string;
  userAgent?: string;
  purchaseEventId?: string;
  capiSent?: boolean;
}

export interface IOrder extends Document {
  orderNumber: string;
  orderAccessTokenHash: string;
  customerId: Types.ObjectId | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  locale: Locale;
  items: IOrderItem[];
  subtotalAmount: number;
  couponCode: string | null;
  discountAmount: number;
  totalAmount: number;
  paymentMode: PaymentMode;
  paymentMethod: PaymentMethod;
  senderNumber: string | null;
  transactionId?: string | null;
  gatewayTrxRef: string | null;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  rejectionReason: string | null;
  expiresAt: Date;
  trackingMeta: IOrderTrackingMeta;
  verifiedBy: Types.ObjectId | null;
  verifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    title: { type: String, required: true },
    originalPrice: { type: Number, required: true, min: 0 },
    price: { type: Number, required: true, min: 0 },
    isDiscounted: { type: Boolean, required: true },
    isBundle: { type: Boolean, required: true },
  },
  { _id: false }
);

const trackingMetaSchema = new Schema<IOrderTrackingMeta>(
  {
    sessionId: { type: String },
    fbp: { type: String },
    fbc: { type: String },
    clientIp: { type: String },
    userAgent: { type: String },
    purchaseEventId: { type: String },
    capiSent: { type: Boolean, default: false },
  },
  { _id: false }
);

const orderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true },
    orderAccessTokenHash: { type: String, required: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", default: null },
    customerName: { type: String, required: true, trim: true },
    customerEmail: { type: String, required: true, lowercase: true, trim: true },
    customerPhone: { type: String, required: true, trim: true },
    locale: { type: String, enum: ["en", "bn"], default: "en" },
    items: { type: [orderItemSchema], required: true },
    subtotalAmount: { type: Number, required: true, min: 0 },
    couponCode: { type: String, default: null, uppercase: true, trim: true },
    discountAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paymentMode: { type: String, enum: ["automated", "manual", "free"], required: true },
    paymentMethod: {
      type: String,
      enum: ["bkash", "nagad", "rocket", "uddoktapay", "sslcommerz", "aamarpay", "free"],
      required: true,
    },
    senderNumber: { type: String, default: null },
    transactionId: { type: String, uppercase: true, trim: true },
    gatewayTrxRef: { type: String, default: null },
    paymentStatus: {
      type: String,
      enum: ["pending", "pending_verification", "paid", "failed", "refunded"],
      default: "pending",
    },
    orderStatus: {
      type: String,
      enum: ["pending", "completed", "cancelled"],
      default: "pending",
    },
    rejectionReason: { type: String, default: null },
    expiresAt: { type: Date, required: true },
    trackingMeta: { type: trackingMetaSchema, default: {} },
    verifiedBy: { type: Schema.Types.ObjectId, ref: "Admin", default: null },
    verifiedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

orderSchema.index({ transactionId: 1 }, { unique: true, sparse: true });
orderSchema.index({ paymentStatus: 1, expiresAt: 1 });
orderSchema.index({ customerEmail: 1, createdAt: -1 });
orderSchema.index({ customerId: 1, createdAt: -1 });

export const OrderModel = model<IOrder>("Order", orderSchema);
