export const DISCOUNT_TYPES = {
  PERCENTAGE: "percentage",
  FIXED: "fixed",
} as const;

export type DiscountType = (typeof DISCOUNT_TYPES)[keyof typeof DISCOUNT_TYPES];

export interface CouponDTO {
  _id: string;
  code: string;
  discountType: DiscountType;
  discountValue: number;
  maxDiscountAmount?: number | null;
  minOrderAmount: number;
  applicableProductIds: string[];
  applicableCategories: string[];
  usageLimitTotal?: number | null;
  usageLimitPerUser: number;
  usedCount: number;
  startDate: string;
  expiresAt: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CouponValidationResultDTO {
  isValid: boolean;
  code: string;
  discountType: DiscountType;
  discountValue: number;
  regularEligibleSubtotal: number;
  discountAmount: number;
  finalTotalAmount: number;
}
