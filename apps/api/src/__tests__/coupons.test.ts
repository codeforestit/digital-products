import { describe, it, expect, afterEach, vi } from "vitest";
import { ERROR_CODES } from "@digital-product/shared";
import { CouponModel } from "../modules/coupons/coupon.model";
import { ProductModel } from "../modules/catalog/product.model";
import { OrderModel } from "../modules/orders/order.model";
import {
  calculateCouponDiscount,
  validateCoupon,
} from "../modules/coupons/coupon.service";

describe("Step 6: Non-Stacking Coupon Engine", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should apply percentage coupon ONLY to regular-priced single items in a mixed cart", () => {
    const result = calculateCouponDiscount(
      {
        code: "SAVE20",
        discountType: "percentage",
        discountValue: 20,
        maxDiscountAmount: 300,
        minOrderAmount: 500,
        applicableProductIds: [],
        applicableCategories: [],
      },
      [
        { _id: "p1", price: 1000, discountPrice: null, productType: "single", category: "templates" },
        { _id: "p2", price: 800, discountPrice: 500, productType: "single", category: "templates" },
        { _id: "p3", price: 1500, discountPrice: null, productType: "bundle", category: "bundles" },
      ]
    );

    // Full cart = 1000 + 500 + 1500 = 3000; regular eligible = 1000 only; 20% of 1000 = 200
    expect(result.regularEligibleSubtotal).toBe(1000);
    expect(result.discountAmount).toBe(200);
    expect(result.finalTotalAmount).toBe(2800);
  });

  it("should reject when minOrderAmount is not met by regular-priced items even if mixed cart exceeds it", () => {
    expect(() =>
      calculateCouponDiscount(
        {
          code: "MIN1200",
          discountType: "fixed",
          discountValue: 100,
          maxDiscountAmount: null,
          minOrderAmount: 1200,
          applicableProductIds: [],
          applicableCategories: [],
        },
        [
          { _id: "p1", price: 1000, discountPrice: null, productType: "single", category: "templates" },
          { _id: "p2", price: 999, discountPrice: null, productType: "bundle", category: "bundles" },
        ]
      )
    ).toThrow("Minimum eligible regular-priced order amount is ৳1200");
  });

  it("should reject with COUPON_NOT_APPLICABLE when cart only has discounted or bundle items", () => {
    expect(() =>
      calculateCouponDiscount(
        {
          code: "REGONLY",
          discountType: "fixed",
          discountValue: 100,
          maxDiscountAmount: null,
          minOrderAmount: 0,
          applicableProductIds: [],
          applicableCategories: [],
        },
        [
          { _id: "p1", price: 800, discountPrice: 500, productType: "single", category: "templates" },
          { _id: "p2", price: 1200, discountPrice: null, productType: "bundle", category: "bundles" },
        ]
      )
    ).toThrow(ERROR_CODES.COUPON_NOT_APPLICABLE === "COUPON_NOT_APPLICABLE" ? /Coupon cannot be applied/ : "");
  });

  it("should clamp fixed discount so totalAmount never drops below 0", () => {
    const result = calculateCouponDiscount(
      {
        code: "FLAT500",
        discountType: "fixed",
        discountValue: 500,
        maxDiscountAmount: null,
        minOrderAmount: 0,
        applicableProductIds: [],
        applicableCategories: [],
      },
      [{ _id: "p1", price: 300, discountPrice: null, productType: "single", category: "ebooks" }]
    );

    expect(result.discountAmount).toBe(300);
    expect(result.finalTotalAmount).toBe(0);
  });

  it("should reject expired coupons and enforce per-user limit by email or phone", async () => {
    vi.spyOn(CouponModel, "findOne").mockReturnValue({
      lean: async () => ({
        code: "OLD10",
        isActive: true,
        startDate: new Date("2025-01-01"),
        expiresAt: new Date("2025-02-01"),
        usageLimitTotal: null,
        usedCount: 0,
      }),
    } as never);

    await expect(
      validateCoupon({
        code: "OLD10",
        items: [{ productId: "6744f1a2c8a1b20012345501" }],
      })
    ).rejects.toMatchObject({ statusCode: 400, code: ERROR_CODES.COUPON_EXPIRED });

    vi.spyOn(CouponModel, "findOne").mockReturnValue({
      lean: async () => ({
        code: "ONCE",
        isActive: true,
        startDate: new Date(Date.now() - 60_000),
        expiresAt: new Date(Date.now() + 60_000),
        usageLimitTotal: 50,
        usageLimitPerUser: 1,
        usedCount: 5,
      }),
    } as never);
    vi.spyOn(OrderModel, "countDocuments").mockResolvedValue(1);
    vi.spyOn(ProductModel, "find").mockReturnValue({
      select: () => ({ lean: async () => [] }),
    } as never);

    await expect(
      validateCoupon({
        code: "ONCE",
        items: [{ productId: "6744f1a2c8a1b20012345501" }],
        customerPhone: "01712345678",
      })
    ).rejects.toMatchObject({ statusCode: 409, code: ERROR_CODES.COUPON_LIMIT_REACHED });
  });
});
