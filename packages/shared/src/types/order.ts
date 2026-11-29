import type { PaymentMode, PaymentMethod, PaymentStatus } from "./payment";
import type { Locale } from "./common";

export const ORDER_STATUSES = {
  PENDING: "pending",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
} as const;

export type OrderStatus = (typeof ORDER_STATUSES)[keyof typeof ORDER_STATUSES];

export interface OrderItemDTO {
  productId: string;
  title: string;
  originalPrice: number;
  price: number;
  isDiscounted: boolean;
  isBundle: boolean;
}

export interface OrderTrackingMetaDTO {
  sessionId?: string;
  fbp?: string;
  fbc?: string;
  clientIp?: string;
  userAgent?: string;
  purchaseEventId?: string;
  capiSent?: boolean;
}

export interface OrderDTO {
  _id: string;
  orderNumber: string;
  orderAccessTokenHash?: string;
  customerId?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  locale: Locale;
  items: OrderItemDTO[];
  subtotalAmount: number;
  couponCode?: string | null;
  discountAmount: number;
  totalAmount: number;
  paymentMode: PaymentMode;
  paymentMethod: PaymentMethod;
  senderNumber?: string | null;
  transactionId?: string | null;
  gatewayTrxRef?: string | null;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  rejectionReason?: string | null;
  expiresAt: string;
  trackingMeta?: OrderTrackingMetaDTO;
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  downloadLinks?: DownloadLinkDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface DownloadLinkDTO {
  productId: string;
  productTitle: string;
  downloadUrl: string;
  expiresAt: string;
  remainingDownloads: number;
}
