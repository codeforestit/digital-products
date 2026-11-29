import { Schema, model, type Document, type Types } from "mongoose";
import type { TrackingEventName, UtmParamsDTO } from "@digital-product/shared";

export interface ITrackingEvent extends Document {
  eventName: TrackingEventName;
  eventId: string;
  sessionId: string;
  customerId: Types.ObjectId | null;
  orderId: Types.ObjectId | null;
  productId: Types.ObjectId | null;
  landingPageId: Types.ObjectId | null;
  utmParams: UtmParamsDTO | null;
  fbp: string | null;
  fbc: string | null;
  clientIp: string | null;
  userAgent: string | null;
  capiStatus: "pending" | "sent" | "failed";
  createdAt: Date;
}

const trackingEventSchema = new Schema<ITrackingEvent>(
  {
    eventName: {
      type: String,
      enum: ["PageView", "ViewContent", "AddToCart", "InitiateCheckout", "Purchase"],
      required: true,
    },
    eventId: { type: String, required: true },
    sessionId: { type: String, required: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", default: null },
    orderId: { type: Schema.Types.ObjectId, ref: "Order", default: null },
    productId: { type: Schema.Types.ObjectId, ref: "Product", default: null },
    landingPageId: { type: Schema.Types.ObjectId, ref: "LandingPage", default: null },
    utmParams: { type: Schema.Types.Mixed, default: null },
    fbp: { type: String, default: null },
    fbc: { type: String, default: null },
    clientIp: { type: String, default: null },
    userAgent: { type: String, default: null },
    capiStatus: { type: String, enum: ["pending", "sent", "failed"], default: "pending" },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

trackingEventSchema.index({ capiStatus: 1, createdAt: 1 });
trackingEventSchema.index({ eventName: 1, createdAt: -1 });

export const TrackingEventModel = model<ITrackingEvent>("TrackingEvent", trackingEventSchema);
