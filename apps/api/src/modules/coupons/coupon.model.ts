import { Schema, model, type Document, type Types } from "mongoose";
import type { DiscountType } from "@digital-product/shared";

export interface ICoupon extends Document {
  code: string;
  discountType: DiscountType;
  discountValue: number;
  maxDiscountAmount: number | null;
  minOrderAmount: number;
  applicableProductIds: Types.ObjectId[];
  applicableCategories: string[];
  usageLimitTotal: number | null;
  usageLimitPerUser: number;
  usedCount: number;
  startDate: Date;
  expiresAt: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const couponSchema = new Schema<ICoupon>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    discountType: { type: String, enum: ["percentage", "fixed"], required: true },
    discountValue: { type: Number, required: true, min: 1 },
    maxDiscountAmount: { type: Number, default: null, min: 1 },
    minOrderAmount: { type: Number, default: 0, min: 0 },
    applicableProductIds: [{ type: Schema.Types.ObjectId, ref: "Product" }],
    applicableCategories: [{ type: String, trim: true }],
    usageLimitTotal: { type: Number, default: null, min: 1 },
    usageLimitPerUser: { type: Number, default: 1, min: 1 },
    usedCount: { type: Number, default: 0, min: 0 },
    startDate: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const CouponModel = model<ICoupon>("Coupon", couponSchema);
