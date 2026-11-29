import { z } from "zod";

export const couponBaseSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, "Coupon code must be at least 3 characters")
    .max(20, "Coupon code must not exceed 20 characters")
    .regex(/^[A-Za-z0-9_-]+$/, "Coupon code must only contain letters, numbers, hyphens or underscores")
    .transform((val) => val.toUpperCase()),
  discountType: z.enum(["percentage", "fixed"]),
  discountValue: z.number().positive("Discount value must be greater than 0"),
  maxDiscountAmount: z.number().positive().nullable().optional(),
  minOrderAmount: z.number().nonnegative().default(0),
  applicableProductIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ObjectId")).default([]),
  applicableCategories: z.array(z.string().trim()).default([]),
  usageLimitTotal: z.number().int().positive().nullable().optional(),
  usageLimitPerUser: z.number().int().positive().default(1),
  startDate: z.coerce.date(),
  expiresAt: z.coerce.date(),
  isActive: z.boolean().default(true),
});

export const createCouponSchema = couponBaseSchema
  .refine(
    (data) => {
      if (data.discountType === "percentage") {
        return data.discountValue >= 1 && data.discountValue <= 100;
      }
      return true;
    },
    {
      message: "Percentage discount must be between 1 and 100",
      path: ["discountValue"],
    }
  )
  .refine(
    (data) => {
      return data.expiresAt.getTime() > data.startDate.getTime();
    },
    {
      message: "Expiration date must be strictly after the start date",
      path: ["expiresAt"],
    }
  );

export type CreateCouponInput = z.infer<typeof createCouponSchema>;

export const updateCouponSchema = couponBaseSchema.partial();
export type UpdateCouponInput = z.infer<typeof updateCouponSchema>;

export const validateCouponSchema = z.object({
  code: z.string().trim().min(1, "Coupon code is required").transform((val) => val.toUpperCase()),
  items: z.array(
    z.object({
      productId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ObjectId"),
    })
  ).min(1, "At least one item is required in cart to apply coupon"),
  customerEmail: z.string().trim().email().toLowerCase().optional(),
  customerPhone: z.string().trim().optional(),
});

export type ValidateCouponInput = z.infer<typeof validateCouponSchema>;
