import { z } from "zod";

export const landingPageSectionTypes = [
  "hero",
  "countdown",
  "benefits",
  "whats_inside",
  "testimonials",
  "faq",
  "express_checkout",
] as const;

export type LandingPageSectionType = (typeof landingPageSectionTypes)[number];

export const landingPageSectionSchema = z.object({
  type: z.enum(landingPageSectionTypes),
  order: z.number().int().nonnegative(),
  isEnabled: z.boolean().default(true),
  content: z.record(z.string(), z.any()).default({}),
});

export const createLandingPageSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters"),
  titleBn: z.string().trim().optional(),
  slug: z
    .string()
    .trim()
    .min(3, "Slug must be at least 3 characters")
    .regex(/^[a-z0-9-]+$/, "Slug must only contain lowercase letters, numbers, and hyphens"),
  targetProductId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid targetProductId"),
  autoCouponCode: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase())
    .nullable()
    .optional(),
  sections: z.array(landingPageSectionSchema).default([]),
  hideHeaderFooter: z.boolean().default(true),
  metaTitle: z.string().trim().max(70).optional(),
  metaTitleBn: z.string().trim().max(70).optional(),
  metaDescription: z.string().trim().max(160).optional(),
  metaDescriptionBn: z.string().trim().max(160).optional(),
  ogImageUrl: z.string().trim().url("Invalid OG Image URL").optional(),
  noIndex: z.boolean().default(false),
  isActive: z.boolean().default(false),
});

export type CreateLandingPageInput = z.infer<typeof createLandingPageSchema>;

export const updateLandingPageSchema = createLandingPageSchema.partial();
export type UpdateLandingPageInput = z.infer<typeof updateLandingPageSchema>;
