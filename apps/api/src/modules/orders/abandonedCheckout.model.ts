import { Schema, model, type Document, type Types } from "mongoose";
import type { Locale } from "@digital-product/shared";

export interface IAbandonedCheckoutItem {
  productId: Types.ObjectId;
  title: string;
  price: number;
}

export interface IAbandonedCheckout extends Document {
  customerEmail: string;
  customerName: string | null;
  locale: Locale;
  items: IAbandonedCheckoutItem[];
  totalAmount: number;
  recoveryToken: string;
  reminderSent: boolean;
  recoveredOrderId: Types.ObjectId | null;
  createdAt: Date;
}

const abandonedCheckoutSchema = new Schema<IAbandonedCheckout>(
  {
    customerEmail: { type: String, required: true, lowercase: true, trim: true },
    customerName: { type: String, default: null },
    locale: { type: String, enum: ["en", "bn"], default: "en" },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
        title: { type: String, required: true },
        price: { type: Number, required: true, min: 0 },
      },
    ],
    totalAmount: { type: Number, required: true, min: 0 },
    recoveryToken: { type: String, required: true, unique: true },
    reminderSent: { type: Boolean, default: false },
    recoveredOrderId: { type: Schema.Types.ObjectId, ref: "Order", default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const AbandonedCheckoutModel = model<IAbandonedCheckout>(
  "AbandonedCheckout",
  abandonedCheckoutSchema
);
