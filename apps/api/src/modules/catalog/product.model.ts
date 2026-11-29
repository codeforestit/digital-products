import { Schema, model, type Document, type Types } from "mongoose";
import type { ProductType } from "@digital-product/shared";

export interface IProductFaq {
  question: string;
  questionBn?: string;
  answer: string;
  answerBn?: string;
}

export interface IProduct extends Document {
  title: string;
  titleBn?: string;
  slug: string;
  description: string;
  descriptionBn?: string;
  productType: ProductType;
  bundleProductIds: Types.ObjectId[];
  crossSellProductIds: Types.ObjectId[];
  price: number;
  discountPrice: number | null;
  category: string;
  tags: string[];
  version: string;
  demoUrl: string | null;
  thumbnailUrl: string;
  thumbnailAlt?: string;
  thumbnailAltBn?: string;
  galleryUrls: string[];
  faqs: IProductFaq[];
  metaTitle?: string;
  metaTitleBn?: string;
  metaDescription?: string;
  metaDescriptionBn?: string;
  ogImageUrl?: string;
  fileKey: string | null;
  fileSize: number | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const faqSubSchema = new Schema<IProductFaq>(
  {
    question: { type: String, required: true },
    questionBn: { type: String },
    answer: { type: String, required: true },
    answerBn: { type: String },
  },
  { _id: false }
);

const productSchema = new Schema<IProduct>(
  {
    title: { type: String, required: true, trim: true },
    titleBn: { type: String, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, required: true },
    descriptionBn: { type: String },
    productType: { type: String, enum: ["single", "bundle"], required: true },
    bundleProductIds: [{ type: Schema.Types.ObjectId, ref: "Product" }],
    crossSellProductIds: [{ type: Schema.Types.ObjectId, ref: "Product" }],
    price: { type: Number, required: true, min: 1 },
    discountPrice: { type: Number, default: null, min: 1 },
    category: { type: String, required: true, trim: true },
    tags: [{ type: String, trim: true }],
    version: { type: String, default: "1.0" },
    demoUrl: { type: String, default: null },
    thumbnailUrl: { type: String, required: true },
    thumbnailAlt: { type: String },
    thumbnailAltBn: { type: String },
    galleryUrls: [{ type: String }],
    faqs: { type: [faqSubSchema], default: [] },
    metaTitle: { type: String, maxlength: 70 },
    metaTitleBn: { type: String, maxlength: 70 },
    metaDescription: { type: String, maxlength: 160 },
    metaDescriptionBn: { type: String, maxlength: 160 },
    ogImageUrl: { type: String },
    fileKey: { type: String, default: null },
    fileSize: { type: Number, default: null, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

productSchema.index({ isActive: 1, category: 1, productType: 1 });
productSchema.index({ bundleProductIds: 1 });
productSchema.index({ title: "text", titleBn: "text", description: "text", tags: "text" });

export const ProductModel = model<IProduct>("Product", productSchema);
