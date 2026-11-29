import { Schema, model, type Document, type Types } from "mongoose";
import type { LandingPageSectionType } from "@digital-product/shared";

export interface ILandingPageSection {
  type: LandingPageSectionType;
  order: number;
  isEnabled: boolean;
  content: Record<string, unknown>;
}

export interface ILandingPage extends Document {
  title: string;
  titleBn?: string;
  slug: string;
  targetProductId: Types.ObjectId;
  autoCouponCode: string | null;
  sections: ILandingPageSection[];
  hideHeaderFooter: boolean;
  metaTitle?: string;
  metaTitleBn?: string;
  metaDescription?: string;
  metaDescriptionBn?: string;
  ogImageUrl?: string;
  noIndex: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const sectionSubSchema = new Schema<ILandingPageSection>(
  {
    type: {
      type: String,
      enum: ["hero", "countdown", "benefits", "whats_inside", "testimonials", "faq", "express_checkout"],
      required: true,
    },
    order: { type: Number, required: true, min: 0 },
    isEnabled: { type: Boolean, default: true },
    content: { type: Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const landingPageSchema = new Schema<ILandingPage>(
  {
    title: { type: String, required: true, trim: true },
    titleBn: { type: String, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    targetProductId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    autoCouponCode: { type: String, default: null, uppercase: true, trim: true },
    sections: { type: [sectionSubSchema], default: [] },
    hideHeaderFooter: { type: Boolean, default: true },
    metaTitle: { type: String, maxlength: 70 },
    metaTitleBn: { type: String, maxlength: 70 },
    metaDescription: { type: String, maxlength: 160 },
    metaDescriptionBn: { type: String, maxlength: 160 },
    ogImageUrl: { type: String },
    noIndex: { type: Boolean, default: false },
    isActive: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const LandingPageModel = model<ILandingPage>("LandingPage", landingPageSchema);
