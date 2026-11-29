import { Schema, model, type Document, type Types } from "mongoose";

export interface IEmailLog extends Document {
  recipientEmail: string;
  triggerKey: string;
  orderId: Types.ObjectId | null;
  subject: string;
  status: "queued" | "sent" | "failed" | "bounced";
  providerMessageId: string | null;
  errorMessage: string | null;
  retryCount: number;
  sentAt: Date | null;
  createdAt: Date;
}

const emailLogSchema = new Schema<IEmailLog>(
  {
    recipientEmail: { type: String, required: true, lowercase: true, trim: true },
    triggerKey: { type: String, required: true },
    orderId: { type: Schema.Types.ObjectId, ref: "Order", default: null },
    subject: { type: String, required: true },
    status: { type: String, enum: ["queued", "sent", "failed", "bounced"], required: true },
    providerMessageId: { type: String, default: null },
    errorMessage: { type: String, default: null },
    retryCount: { type: Number, default: 0, min: 0 },
    sentAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

emailLogSchema.index({ status: 1, createdAt: 1 });

export const EmailLogModel = model<IEmailLog>("EmailLog", emailLogSchema);
