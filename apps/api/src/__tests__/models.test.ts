import { describe, it, expect } from "vitest";
import {
  AdminModel,
  CustomerModel,
  SessionModel,
  AuthTokenModel,
  ProductModel,
  LandingPageModel,
  CartModel,
  ReviewModel,
  CouponModel,
  OrderModel,
  AbandonedCheckoutModel,
  DownloadTokenModel,
  EmailTemplateModel,
  EmailLogModel,
  TrackingEventModel,
  CapiEventLogModel,
  IntegrationSettingModel,
  AuditLogModel,
} from "../models/index";

function hasIndex(
  indexes: Array<[Record<string, unknown>, Record<string, unknown>]>,
  keys: Record<string, unknown>,
  opts?: Record<string, unknown>
): boolean {
  return indexes.some(([idxKeys, idxOpts]) => {
    const keysMatch = JSON.stringify(idxKeys) === JSON.stringify(keys);
    if (!keysMatch) return false;
    if (!opts) return true;
    return Object.entries(opts).every(([k, v]) => idxOpts[k] === v);
  });
}

describe("Step 3: Mongoose Models & Indexes (18 Collections)", () => {
  it("should export all 18 Mongoose models", () => {
    const models = [
      AdminModel,
      CustomerModel,
      SessionModel,
      AuthTokenModel,
      ProductModel,
      LandingPageModel,
      CartModel,
      ReviewModel,
      CouponModel,
      OrderModel,
      AbandonedCheckoutModel,
      DownloadTokenModel,
      EmailTemplateModel,
      EmailLogModel,
      TrackingEventModel,
      CapiEventLogModel,
      IntegrationSettingModel,
      AuditLogModel,
    ];
    expect(models).toHaveLength(18);
    for (const m of models) {
      expect(m.modelName).toBeTruthy();
    }
  });

  it("should declare TTL indexes on Session and AuthToken", () => {
    expect(hasIndex(SessionModel.schema.indexes(), { expiresAt: 1 }, { expireAfterSeconds: 0 })).toBe(true);
    expect(hasIndex(AuthTokenModel.schema.indexes(), { expiresAt: 1 }, { expireAfterSeconds: 0 })).toBe(true);
  });

  it("should declare unique, sparse, text, and compound indexes on Product, Order, Review, TrackingEvent, and AuditLog", () => {
    const productIndexes = ProductModel.schema.indexes();
    expect(hasIndex(productIndexes, { isActive: 1, category: 1, productType: 1 })).toBe(true);
    expect(hasIndex(productIndexes, { bundleProductIds: 1 })).toBe(true);
    expect(hasIndex(productIndexes, { title: "text", titleBn: "text", description: "text", tags: "text" })).toBe(true);

    const orderIndexes = OrderModel.schema.indexes();
    expect(hasIndex(orderIndexes, { transactionId: 1 }, { unique: true, sparse: true })).toBe(true);
    expect(hasIndex(orderIndexes, { paymentStatus: 1, expiresAt: 1 })).toBe(true);
    expect(hasIndex(orderIndexes, { customerEmail: 1, createdAt: -1 })).toBe(true);
    expect(hasIndex(orderIndexes, { customerId: 1, createdAt: -1 })).toBe(true);

    expect(hasIndex(ReviewModel.schema.indexes(), { orderId: 1, productId: 1 }, { unique: true })).toBe(true);
    expect(hasIndex(DownloadTokenModel.schema.indexes(), { orderId: 1, productId: 1 })).toBe(true);
    expect(hasIndex(TrackingEventModel.schema.indexes(), { capiStatus: 1, createdAt: 1 })).toBe(true);
    expect(hasIndex(TrackingEventModel.schema.indexes(), { eventName: 1, createdAt: -1 })).toBe(true);
    expect(hasIndex(AuditLogModel.schema.indexes(), { actorId: 1, createdAt: -1 })).toBe(true);
  });
});
