import { Schema, model, type Document } from "mongoose";
import type { Locale } from "@digital-product/shared";

export interface ICustomer extends Document {
  email: string;
  passwordHash: string | null;
  name: string;
  phone: string;
  preferredLocale: Locale;
  marketingOptIn: boolean;
  isSuppressed: boolean;
  lastLogin: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const customerSchema = new Schema<ICustomer>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, default: null },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    preferredLocale: { type: String, enum: ["en", "bn"], default: "en" },
    marketingOptIn: { type: Boolean, default: false },
    isSuppressed: { type: Boolean, default: false },
    lastLogin: { type: Date, default: null },
  },
  { timestamps: true }
);

export const CustomerModel = model<ICustomer>("Customer", customerSchema);
