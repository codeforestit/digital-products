import type http from "node:http";
import mongoose from "mongoose";
import { UnrecoverableError } from "bullmq";
import { describe, it, expect, afterEach, vi } from "vitest";
import { createApp } from "../app";
import { IntegrationSettingModel } from "../modules/settings/integrationSetting.model";
import { TrackingEventModel } from "../modules/tracking/trackingEvent.model";
import { CapiEventLogModel } from "../modules/tracking/capiEventLog.model";
import { OrderModel } from "../modules/orders/order.model";
import { CouponModel } from "../modules/coupons/coupon.model";
import {
  buildHashedUserData,
  dispatchCapiEvent,
  sha256Normalized,
} from "../modules/tracking/capi.service";
import { expireUnpaidOrder } from "../queues/reconcile.worker";
import { getMaskedIntegrationSettings } from "../modules/settings/adminAnalytics.service";
import { encryptSecret } from "../utils/crypto";

describe("Step 10: First-Party Tracking, Meta CAPI & Reconciliation", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should normalize and SHA-256 hash PII (em, ph with 880, fn, ln) for Meta CAPI", () => {
    const userData = buildHashedUserData({
      eventName: "Purchase",
      eventId: "evt-1",
      customerEmail: " Tanvir@Example.com ",
      customerPhone: "01712345678",
      customerName: "Tanvir Ahmed",
      fbp: "fb.1.123",
    });

    expect(userData.em).toEqual([sha256Normalized("tanvir@example.com")]);
    expect(userData.ph).toEqual([sha256Normalized("8801712345678")]);
    expect(userData.fn).toEqual([sha256Normalized("tanvir")]);
    expect(userData.ln).toEqual([sha256Normalized("ahmed")]);
    expect(userData.fbp).toBe("fb.1.123");
  });

  it("should halt on 400/401 (UnrecoverableError) and throw retryable error on 429/500", async () => {
    vi.spyOn(IntegrationSettingModel, "findOne").mockReturnValue({
      lean: async () => ({
        isCapiEnabled: true,
        metaPixelId: "123456789",
        capiAccessTokenEncrypted: encryptSecret("meta-token-secret"),
      }),
    } as never);
    vi.spyOn(CapiEventLogModel, "create").mockResolvedValue({} as never);
    vi.spyOn(TrackingEventModel, "updateOne").mockResolvedValue({} as never);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { message: "Invalid OAuth token" } }), { status: 401 })
    );
    await expect(
      dispatchCapiEvent({ trackingEventId: "t1", eventName: "PageView", eventId: "e1" })
    ).rejects.toThrow(UnrecoverableError);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { message: "Rate limit" } }), { status: 429 })
    );
    await expect(
      dispatchCapiEvent({ trackingEventId: "t2", eventName: "PageView", eventId: "e2" })
    ).rejects.toThrow("Meta CAPI transient failure (429)");
  });

  it("should filter bots and set HttpOnly _fpt_id/_fbp cookies on POST /api/v1/track", async () => {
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
      const createSpy = vi
        .spyOn(TrackingEventModel, "create")
        .mockResolvedValue({ _id: "trk-new" } as never);

      const botRes = await fetch(`${baseUrl}/api/v1/track`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "user-agent": "curl/8.0.1",
        },
        body: JSON.stringify({ eventName: "PageView", eventId: "e-bot" }),
      });
      const botJson = (await botRes.json()) as { data: { filtered?: boolean } };
      expect(botJson.data.filtered).toBe(true);
      expect(createSpy).not.toHaveBeenCalled();

      const userRes = await fetch(`${baseUrl}/api/v1/track`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "user-agent": "Mozilla/5.0",
        },
        body: JSON.stringify({ eventName: "ViewContent", eventId: "e-user" }),
      });
      expect(userRes.status).toBe(200);
      const setCookie = userRes.headers.get("set-cookie") || "";
      expect(setCookie).toContain("_fpt_id=");
      expect(setCookie).toContain("HttpOnly");
      expect(setCookie).toContain("_fbp=");
      expect(createSpy).toHaveBeenCalledTimes(1);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("should expire unpaid orders and release reserved coupons atomically", async () => {
    const fakeSession = {
      withTransaction: vi.fn(async (fn: () => Promise<void>) => fn()),
      endSession: vi.fn(async () => {}),
    };
    vi.spyOn(mongoose, "startSession").mockResolvedValue(fakeSession as never);

    vi.spyOn(OrderModel, "findOneAndUpdate").mockResolvedValue({
      _id: "ord-exp",
      orderNumber: "ORD-EXP1",
      customerName: "Buyer",
      customerEmail: "buyer@test.com",
      locale: "en",
      couponCode: "SAVE10",
    } as never);

    const couponSpy = vi
      .spyOn(CouponModel, "updateOne")
      .mockResolvedValue({ modifiedCount: 1 } as never);

    const didExpire = await expireUnpaidOrder("ord-exp");
    expect(didExpire).toBe(true);
    expect(couponSpy).toHaveBeenCalledWith(
      { code: "SAVE10", usedCount: { $gt: 0 } },
      { $inc: { usedCount: -1 } },
      { session: fakeSession }
    );
  });

  it("should mask encrypted secrets in GET /api/v1/admin/settings", async () => {
    vi.spyOn(IntegrationSettingModel, "findOne").mockReturnValue({
      lean: async () => ({
        paymentProviders: {
          automated: {
            uddoktapay: { isEnabled: true, baseUrl: "https://sandbox.uddoktapay.com", apiKeyEncrypted: "enc" },
          },
          manual: {},
        },
        metaPixelId: "999",
        capiAccessTokenEncrypted: "enc-capi",
        smtpPassEncrypted: "enc-smtp",
        isCapiEnabled: true,
        mailTransport: "smtp",
        defaultDownloadExpiryHours: 48,
        defaultMaxDownloads: 5,
      }),
    } as never);

    const masked = await getMaskedIntegrationSettings();
    expect(masked.hasCapiAccessToken).toBe(true);
    expect(masked.hasSmtpPass).toBe(true);
    expect(masked.paymentProviders.automated.uddoktapay.hasApiKey).toBe(true);
    expect(masked).not.toHaveProperty("capiAccessTokenEncrypted");
    expect(masked).not.toHaveProperty("smtpPassEncrypted");
  });
});
