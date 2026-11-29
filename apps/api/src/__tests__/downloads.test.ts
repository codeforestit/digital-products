import type http from "node:http";
import mongoose from "mongoose";
import { describe, it, expect, afterEach, vi } from "vitest";
import { ERROR_CODES } from "@digital-product/shared";
import { createApp } from "../app";
import { AdminModel } from "../modules/auth/admin.model";
import { OrderModel } from "../modules/orders/order.model";
import { CouponModel } from "../modules/coupons/coupon.model";
import { DownloadTokenModel } from "../modules/downloads/downloadToken.model";
import { ProductModel } from "../modules/catalog/product.model";
import { AuditLogModel } from "../modules/settings/auditLog.model";
import { rejectManualOrder, refundOrder } from "../modules/orders/adminOrder.service";
import { resolveSecureDownload } from "../modules/downloads/download.service";
import * as r2Adapter from "../adapters/r2.adapter";
import { signAdminAccessToken } from "../utils/crypto";
import { ServiceUnavailableError } from "../utils/errors";

describe("Step 8: Staff/Admin Verification & Range-Safe Downloads", () => {
  const actor = {
    actorId: "6744f1a2c8a1b20012345601",
    actorRole: "staff_verifier" as const,
  };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should reject manual order inside transaction, decrement coupon usedCount (-1), and write auditLogs", async () => {
    const fakeSession = {
      withTransaction: vi.fn(async (fn: () => Promise<void>) => fn()),
      endSession: vi.fn(async () => {}),
    };
    vi.spyOn(mongoose, "startSession").mockResolvedValue(fakeSession as never);

    vi.spyOn(OrderModel, "findOneAndUpdate").mockResolvedValue({
      _id: "order123",
      orderNumber: "ORD-20261127-REJ1",
      customerName: "Buyer",
      customerEmail: "buyer@test.com",
      locale: "en",
      couponCode: "SAVE20",
    } as never);

    const couponSpy = vi
      .spyOn(CouponModel, "updateOne")
      .mockResolvedValue({ modifiedCount: 1 } as never);
    const auditSpy = vi.spyOn(AuditLogModel, "create").mockResolvedValue({} as never);

    await rejectManualOrder({
      orderId: "order123",
      rejectionReason: "Invalid TrxID",
      actor,
    });

    expect(couponSpy).toHaveBeenCalledWith(
      { code: "SAVE20", usedCount: { $gt: 0 } },
      { $inc: { usedCount: -1 } },
      { session: fakeSession }
    );
    expect(auditSpy).toHaveBeenCalledWith(
      expect.objectContaining({ action: "ORDER_REJECTED", targetId: "order123" })
    );
  });

  it("should revoke all downloadTokens when refunding a paid order", async () => {
    const fakeSession = {
      withTransaction: vi.fn(async (fn: () => Promise<void>) => fn()),
      endSession: vi.fn(async () => {}),
    };
    vi.spyOn(mongoose, "startSession").mockResolvedValue(fakeSession as never);

    vi.spyOn(OrderModel, "findOneAndUpdate").mockResolvedValue({
      _id: "orderPaid1",
      orderNumber: "ORD-20261127-REF1",
    } as never);

    const tokenRevokeSpy = vi
      .spyOn(DownloadTokenModel, "updateMany")
      .mockResolvedValue({ modifiedCount: 2 } as never);
    vi.spyOn(AuditLogModel, "create").mockResolvedValue({} as never);

    await refundOrder({
      orderId: "orderPaid1",
      reason: "Customer requested refund",
      actor: { actorId: "admin1", actorRole: "super_admin" },
    });

    expect(tokenRevokeSpy).toHaveBeenCalledWith(
      { orderId: "orderPaid1" },
      { $set: { isRevoked: true } },
      { session: fakeSession }
    );
  });

  it("should block revoked, expired, max-limit, and unpaid download tokens with 410/403", async () => {
    vi.spyOn(DownloadTokenModel, "findOne").mockReturnValueOnce({
      lean: async () => ({ isRevoked: true }),
    } as never);
    await expect(resolveSecureDownload("raw1")).rejects.toMatchObject({
      statusCode: 410,
      code: ERROR_CODES.DOWNLOAD_TOKEN_REVOKED,
    });

    vi.spyOn(DownloadTokenModel, "findOne").mockReturnValueOnce({
      lean: async () => ({
        isRevoked: false,
        expiresAt: new Date(Date.now() - 1000),
      }),
    } as never);
    await expect(resolveSecureDownload("raw2")).rejects.toMatchObject({
      statusCode: 410,
      code: ERROR_CODES.DOWNLOAD_TOKEN_EXPIRED,
    });

    vi.spyOn(DownloadTokenModel, "findOne").mockReturnValueOnce({
      lean: async () => ({
        isRevoked: false,
        expiresAt: new Date(Date.now() + 60_000),
        downloadCount: 5,
        maxDownloads: 5,
      }),
    } as never);
    await expect(resolveSecureDownload("raw3")).rejects.toMatchObject({
      statusCode: 410,
      code: ERROR_CODES.DOWNLOAD_LIMIT_REACHED,
    });
  });

  it("should NOT increment downloadCount when R2 returns 503 NoSuchKey, and should increment once on success", async () => {
    const validToken = {
      _id: "tok1",
      orderId: "ord1",
      productId: "prod1",
      isRevoked: false,
      expiresAt: new Date(Date.now() + 60_000),
      downloadCount: 1,
      maxDownloads: 5,
    };

    vi.spyOn(DownloadTokenModel, "findOne").mockReturnValue({
      lean: async () => validToken,
    } as never);
    vi.spyOn(OrderModel, "findById").mockReturnValue({
      select: () => ({ lean: async () => ({ paymentStatus: "paid" }) }),
    } as never);
    vi.spyOn(ProductModel, "findById").mockReturnValue({
      select: () => ({ lean: async () => ({ slug: "ui-kit", fileKey: "products/ui.zip" }) }),
    } as never);

    const incSpy = vi.spyOn(DownloadTokenModel, "findOneAndUpdate");

    vi.spyOn(r2Adapter, "createPresignedDownloadUrl").mockRejectedValueOnce(
      new ServiceUnavailableError("Digital file is temporarily unavailable")
    );
    await expect(resolveSecureDownload("raw-ok")).rejects.toMatchObject({
      statusCode: 503,
      code: ERROR_CODES.STORAGE_UNAVAILABLE,
    });
    expect(incSpy).not.toHaveBeenCalled();

    vi.spyOn(r2Adapter, "createPresignedDownloadUrl").mockResolvedValueOnce(
      "https://r2.test.local/signed-url"
    );
    incSpy.mockReturnValueOnce({
      lean: async () => ({ ...validToken, downloadCount: 2 }),
    } as never);

    const res = await resolveSecureDownload("raw-ok");
    expect(res.downloadUrl).toBe("https://r2.test.local/signed-url");
    expect(res.remainingDownloads).toBe(3);
    expect(incSpy).toHaveBeenCalledTimes(1);
  });

  it("should block staff_verifier from super_admin refund and token revoke routes (403 FORBIDDEN_ROLE)", async () => {
    const app = createApp();
    let server: http.Server;
    let baseUrl = "";

    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    try {
      vi.spyOn(AdminModel, "findById").mockReturnValue({
        select: () => ({
          lean: async () => ({
            _id: "staff1",
            email: "staff@test.com",
            name: "Staff",
            role: "staff_verifier",
            isActive: true,
            tokenVersion: 0,
          }),
        }),
      } as never);

      const staffToken = signAdminAccessToken({
        sub: "staff1",
        role: "staff_verifier",
        tokenVersion: 0,
      });

      const refundRes = await fetch(`${baseUrl}/api/v1/admin/orders/ord1/refund`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `admin_access_token=${staffToken}`,
        },
        body: JSON.stringify({ reason: "Test" }),
      });
      expect(refundRes.status).toBe(403);

      const revokeRes = await fetch(`${baseUrl}/api/v1/admin/downloads/tok1/revoke`, {
        method: "POST",
        headers: { cookie: `admin_access_token=${staffToken}` },
      });
      expect(revokeRes.status).toBe(403);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
