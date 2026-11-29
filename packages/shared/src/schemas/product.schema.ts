import { z } from "zod";

export const productFaqSchema = z.object({
  question: z.string().trim().min(3, "Question is required"),
  questionBn: z.string().trim().optional(),
  answer: z.string().trim().min(3, "Answer is required"),
  answerBn: z.string().trim().optional(),
});

export const productBaseSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters"),
  titleBn: z.string().trim().optional(),
  slug: z
    .string()
    .trim()
    .min(3, "Slug must be at least 3 characters")
    .regex(/^[a-z0-9-]+$/, "Slug must only contain lowercase letters, numbers, and hyphens"),
  description: z.string().trim().min(10, "Description must be at least 10 characters"),
  descriptionBn: z.string().trim().optional(),
  productType: z.enum(["single", "bundle"]),
  bundleProductIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ObjectId")).default([]),
  crossSellProductIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ObjectId")).default([]),
  price: z.number().positive("Price must be greater than 0"),
  discountPrice: z.number().positive("Discount price must be greater than 0").nullable().optional(),
  category: z.string().trim().min(2, "Category is required"),
  tags: z.array(z.string().trim()).default([]),
  version: z.string().trim().default("1.0"),
  demoUrl: z.string().trim().url("Invalid demo URL").nullable().optional(),
  thumbnailUrl: z.string().trim().url("Thumbnail URL must be a valid URL"),
  thumbnailAlt: z.string().trim().optional(),
  thumbnailAltBn: z.string().trim().optional(),
  galleryUrls: z.array(z.string().trim().url("Invalid gallery URL")).default([]),
  faqs: z.array(productFaqSchema).default([]),
  metaTitle: z.string().trim().max(70).optional(),
  metaTitleBn: z.string().trim().max(70).optional(),
  metaDescription: z.string().trim().max(160).optional(),
  metaDescriptionBn: z.string().trim().max(160).optional(),
  ogImageUrl: z.string().trim().url("Invalid OG Image URL").optional(),
  fileKey: z.string().trim().optional(),
  fileSize: z.number().nonnegative().optional(),
  isActive: z.boolean().default(true),
});

export const createProductSchema = productBaseSchema
  .refine(
    (data) => {
      if (data.discountPrice != null && data.discountPrice !== undefined) {
        return data.discountPrice < data.price;
      }
      return true;
    },
    {
      message: "Discount price must be strictly less than regular price",
      path: ["discountPrice"],
    }
  )
  .refine(
    (data) => {
      if (data.productType === "bundle") {
        return data.bundleProductIds.length >= 2;
      }
      return true;
    },
    {
      message: "Bundle products must include at least 2 single products",
      path: ["bundleProductIds"],
    }
  )
  .refine(
    (data) => {
      if (data.productType === "single") {
        return !!data.fileKey;
      }
      return true;
    },
    {
      message: "Digital file key is required for single products",
      path: ["fileKey"],
    }
  );

export type CreateProductInput = z.infer<typeof createProductSchema>;

export const updateProductSchema = productBaseSchema.partial();
export type UpdateProductInput = z.infer<typeof updateProductSchema>;

export const queryProductsSchema = z.object({
  locale: z.enum(["en", "bn"]).default("en"),
  category: z.string().trim().optional(),
  productType: z.enum(["single", "bundle"]).optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().positive().optional(),
  q: z.string().trim().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(12),
});

export type QueryProductsInput = z.infer<typeof queryProductsSchema>;

export const presignUploadSchema = z.object({
  bucketType: z.enum(["private", "public"]),
  fileName: z.string().trim().min(1, "fileName is required").max(255),
  contentType: z.string().trim().min(3, "contentType is required"),
  fileSize: z.number().int().positive("fileSize must be positive"),
});

export type PresignUploadInput = z.infer<typeof presignUploadSchema>;
