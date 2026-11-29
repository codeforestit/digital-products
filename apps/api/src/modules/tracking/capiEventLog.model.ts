import { Schema, model, type Document, type Types } from "mongoose";

export interface ICapiEventLog extends Document {
  eventName: string;
  eventId: string;
  trackingEventId: Types.ObjectId | null;
  orderId: Types.ObjectId | null;
  status: "sent" | "failed";
  metaResponse: unknown;
  createdAt: Date;
}

const capiEventLogSchema = new Schema<ICapiEventLog>(
  {
    eventName: { type: String, required: true },
    eventId: { type: String, required: true },
    trackingEventId: { type: Schema.Types.ObjectId, ref: "TrackingEvent", default: null },
    orderId: { type: Schema.Types.ObjectId, ref: "Order", default: null },
    status: { type: String, enum: ["sent", "failed"], required: true },
    metaResponse: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const CapiEventLogModel = model<ICapiEventLog>("CapiEventLog", capiEventLogSchema);
