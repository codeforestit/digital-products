export const TRACKING_EVENT_NAMES = {
  PAGE_VIEW: "PageView",
  VIEW_CONTENT: "ViewContent",
  ADD_TO_CART: "AddToCart",
  INITIATE_CHECKOUT: "InitiateCheckout",
  PURCHASE: "Purchase",
} as const;

export type TrackingEventName = (typeof TRACKING_EVENT_NAMES)[keyof typeof TRACKING_EVENT_NAMES];

export interface UtmParamsDTO {
  source?: string;
  medium?: string;
  campaign?: string;
  term?: string;
  content?: string;
}

export interface TrackingEventDTO {
  _id: string;
  eventName: TrackingEventName;
  eventId: string;
  sessionId: string;
  customerId?: string | null;
  orderId?: string | null;
  productId?: string | null;
  landingPageId?: string | null;
  utmParams?: UtmParamsDTO;
  fbp?: string | null;
  fbc?: string | null;
  clientIp?: string | null;
  userAgent?: string | null;
  capiStatus: "pending" | "sent" | "failed";
  createdAt: string;
}
