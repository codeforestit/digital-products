import mongoose from "mongoose";
import { describe, it, expect, afterEach, vi } from "vitest";
import { ERROR_CODES } from "@digital-product/shared";
import { ProductModel } from "../modules/catalog/product.model";
import { CouponModel } from "../modules/coupons/coupon.model";
import { OrderModel } from "../modules/orders/order.model";
import { DownloadTokenModel } from "../modules/downloads/downloadToken.model";
import { IntegrationSettingModel } from "../modules/settings/integrationSetting.model";
import { TrackingEventModel } from "../modules/tracking/trackingEvent.model";
import {
  createOrder,
  fulfillOrder,
  getOrderByNumber,
  revalidateCart,
} from "../modules/orders/order.service";
import { releaseCouponInTx } from "../modules/coupons/coupon.service";
import { verifyUddoktaPaySignature } from "../adapters/uddoktapay.adapter";

describe("Step 7: Cart Revalidation, Orders, ৳0 Bypass & Hybrid MFS", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should revalidate cart and list removed inactive/missing product IDs", async () => {
    const id1 = "6744f1a2c8a1b20012345501";
    const id2 = "6744f1a2c8a1b20012345502";

    vi.spyOn(ProductModel, "find").mockReturnValue({
      select: () => ({
        lean: async () => [
          {
            _id: id1,
            title: "Active UI Kit",
            slug: "active-ui-kit",
            price: 500,
            discountPrice: null,
            productType: "single",
            thumbnailUrl: "https://cdn.test.local/1.webp",
            isActive: true,
          },
        ],
      }),
    } as never);

    const result = await revalidateCart([id1, id2]);
    expect(result.items).toHaveLength(1);
    expect(result.removedIds).toEqual([id2]);
  });

  it("should process ৳0 bypass order inside a transaction, reserve coupon, and issue downloadTokens", async () => {
    const prodId = "6744f1a2c8a1b20012345501";
    const fakeSession = {
      withTransaction: vi.fn(async (fn: () => Promise<void>) => fn()),
      endSession: vi.fn(async () => {}),
    };
    vi.spyOn(mongoose, "startSession").mockResolvedValue(fakeSession as never);

    vi.spyOn(ProductModel, "find").mockReturnValue({
      select: () => ({
        lean: async () => [
          {
            _id: prodId,
            title: "Pro Template",
            price: 500,
            discountPrice: null,
            productType: "single",
            category: "templates",
          },
        ],
      }),
    } as never);

    vi.spyOn(CouponModel, "findOne").mockReturnValue({
      lean: async () => ({
        code: "FREE100",
        discountType: "percentage",
        discountValue: 100,
        maxDiscountAmount: null,
        minOrderAmount: 0,
        applicableProductIds: [],
        applicableCategories: [],
        usageLimitTotal: 10,
        usageLimitPerUser: 1,
        usedCount: 0,
        startDate: new Date(Date.now() - 60_000),
        expiresAt: new Date(Date.now() + 60_000),
        isActive: true,
      }),
    } as never);

    vi.spyOn(OrderModel, "countDocuments").mockResolvedValue(0);
    const couponReserveSpy = vi
      .spyOn(CouponModel, "findOneAndUpdate")
      .mockResolvedValue({ code: "FREE100", usedCount: 1 } as never);

    vi.spyOn(IntegrationSettingModel, "findOne").mockReturnValue({
      select: () => ({ lean: async () => ({ defaultDownloadExpiryHours: 48, defaultMaxDownloads: 5 }) }),
    } as never);

    vi.spyOn(OrderModel, "create").mockResolvedValue([
      {
        _id: new mongoose.Types.ObjectId(),
        orderNumber: "ORD-20261127-FREE01",
        customerName: "Test Buyer",
        customerEmail: "buyer@test.com",
        customerPhone: "01712345678",
        locale: "en",
        items: [{ productId: prodId, title: "Pro Template", originalPrice: 500, price: 500, isDiscounted: false, isBundle: false }],
        totalAmount: 0,
        paymentMode: "free",
        paymentStatus: "paid",
        orderStatus: "completed",
        trackingMeta: { purchaseEventId: "evt-123" },
      },
    ] as never);

    const tokenInsertSpy = vi.spyOn(DownloadTokenModel, "insertMany").mockResolvedValue([] as never);
    vi.spyOn(TrackingEventModel, "create").mockResolvedValue({ _id: "trk1" } as never);

    const res = await createOrder({
      items: [{ productId: prodId }],
      customerName: "Test Buyer",
      customerEmail: "buyer@test.com",
      customerPhone: "01712345678",
      locale: "en",
      couponCode: "FREE100",
      paymentMode: "manual",
      paymentMethod: "bkash",
      senderNumber: "01712345678",
      transactionId: "IGNORED123",
      marketingOptIn: false,
    });

    expect(couponReserveSpy).toHaveBeenCalled();
    expect(tokenInsertSpy).toHaveBeenCalled();
    expect(res.paymentStatus).toBe("paid");
    expect(res.orderStatus).toBe("completed");
    expect(res.downloadLinks).toHaveLength(1);
  });

  it("should enforce atomic fulfillment guard (409 ORDER_ALREADY_PROCESSED) and expand bundle tokens", async () => {
    const fakeSession = {
      withTransaction: vi.fn(async (fn: () => Promise<void>) => fn()),
      endSession: vi.fn(async () => {}),
    };
    vi.spyOn(mongoose, "startSession").mockResolvedValue(fakeSession as never);
    vi.spyOn(IntegrationSettingModel, "findOne").mockReturnValue({
      select: () => ({ lean: async () => ({ defaultDownloadExpiryHours: 48, defaultMaxDownloads: 5 }) }),
    } as never);

    // Simulate concurrent second approval returning null
    vi.spyOn(OrderModel, "findOneAndUpdate").mockResolvedValueOnce(null as never);
    await expect(fulfillOrder({ orderId: "6744f1a2c8a1b20012345999" })).rejects.toMatchObject({
      statusCode: 409,
      code: ERROR_CODES.ORDER_ALREADY_PROCESSED,
    });

    // Simulate bundle order fulfillment expanding into 2 child tokens
    vi.spyOn(OrderModel, "findOneAndUpdate").mockResolvedValueOnce({
      _id: new mongoose.Types.ObjectId(),
      orderNumber: "ORD-20261127-BND01",
      customerName: "Bundle Buyer",
      customerEmail: "bundle@test.com",
      customerPhone: "01712345678",
      locale: "bn",
      items: [{ productId: "bundle1", isBundle: true }],
      totalAmount: 999,
      trackingMeta: { purchaseEventId: "evt-bundle" },
    } as never);

    vi.spyOn(ProductModel, "find").mockReturnValue({
      select: () => ({
        session: () => ({
          lean: async () => [
            {
              _id: "bundle1",
              bundleProductIds: ["6744f1a2c8a1b20012345501", "6744f1a2c8a1b20012345502"],
            },
          ],
        }),
      }),
    } as never);

    const tokenInsertSpy = vi.spyOn(DownloadTokenModel, "insertMany").mockResolvedValue([] as never);
    vi.spyOn(TrackingEventModel, "create").mockResolvedValue({ _id: "trk2" } as never);

    const fulfilled = await fulfillOrder({ orderId: "6744f1a2c8a1b20012345999" });
    expect(fulfilled.tokens).toHaveLength(2);
    expect(tokenInsertSpy).toHaveBeenCalled();
  });

  it("should atomically release coupon usage on rejection/expiry and verify UddoktaPay signatures", async () => {
    const updateSpy = vi.spyOn(CouponModel, "updateOne").mockResolvedValue({ modifiedCount: 1 } as never);
    await releaseCouponInTx("FLASH20", {} as never);
    expect(updateSpy).toHaveBeenCalledWith(
      { code: "FLASH20", usedCount: { $gt: 0 } },
      { $inc: { usedCount: -1 } },
      { session: {} }
    );

    expect(verifyUddoktaPaySignature("secret_key_123", "secret_key_123")).toBe(true);
    expect(verifyUddoktaPaySignature("wrong_key_1234", "secret_key_123")).toBe(false);
  });

  it("should block guest order lookup without valid orderAccessToken", async () => {
    vi.spyOn(OrderModel, "findOne").mockReturnValue({
      lean: async () => ({
        _id: "o1",
        orderNumber: "ORD-123",
        orderAccessTokenHash: "valid-hash",
        paymentStatus: "pending",
      }),
    } as never);

    await expect(
      getOrderByNumber({ orderNumber: "ORD-123", accessToken: "wrong-token" })
    ).rejects.toMatchObject({
      statusCode: 403,
      code: ERROR_CODES.INVALID_ORDER_ACCESS_TOKEN,
    });
  });
});
