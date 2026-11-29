import crypto from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../modules/orders/order.model", () => ({
  OrderModel: {
    find: vi.fn(),
  },
}));

vi.mock("../modules/tracking/trackingEvent.model", () => ({
  TrackingEventModel: {
    find: vi.fn(),
  },
}));

import { OrderModel } from "../modules/orders/order.model";
import { TrackingEventModel } from "../modules/tracking/trackingEvent.model";
import { createBkashPayment, executeBkashPayment } from "../modules/orders/gateways/bkash.adapter";
import { signNagadPayload, verifyNagadSignature } from "../modules/orders/gateways/nagad.adapter";
import {
  convertBdtToCurrency,
  verifyStripeWebhookSignature,
} from "../modules/orders/gateways/stripe.adapter";
import {
  sendBdSmsDownloadDelivery,
  sendWhatsAppDownloadDelivery,
} from "../adapters/messaging.adapter";
import { getRoasAttributionAnalytics } from "../modules/settings/roasAnalytics.service";

describe("Step 15: Direct Merchant APIs, WhatsApp/SMS & ROAS Dashboards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it("creates and executes bKash tokenized payment", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id_token: "bkash-jwt" }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ paymentID: "PAY-1", bkashURL: "https://bkash.test/pay/1" }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id_token: "bkash-jwt" }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          transactionStatus: "Completed",
          trxID: "TRX-BK1",
          amount: "1200.00",
          merchantInvoiceNumber: "ORD-1",
        }),
      } as Response);

    const cfg = {
      baseUrl: "https://tokenized.sandbox.bka.sh/v1.2.0-beta",
      appKey: "k",
      appSecret: "s",
      username: "u",
      password: "p",
      callbackUrl: "https://store.test/cb",
    };

    const created = await createBkashPayment(
      { orderNumber: "ORD-1", amount: 1200, payerReference: "01711000000" },
      cfg
    );
    expect(created).toEqual({ paymentID: "PAY-1", bkashURL: "https://bkash.test/pay/1" });

    const executed = await executeBkashPayment("PAY-1", cfg);
    expect(executed.verified).toBe(true);
    expect(executed.trxID).toBe("TRX-BK1");
    expect(fetchSpy).toHaveBeenCalledTimes(4);
  });

  it("signs and verifies Nagad RSA-SHA256 payloads", () => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
      modulusLength: 1024,
      publicKeyEncoding: { type: "spki", format: "pem" },
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
    });

    const payload = JSON.stringify({ orderId: "ORD-2", amount: 500 });
    const sig = signNagadPayload(payload, privateKey);

    expect(verifyNagadSignature(payload, sig, publicKey)).toBe(true);
    expect(verifyNagadSignature(payload + "tamper", sig, publicKey)).toBe(false);
  });

  it("converts BDT to multi-currency and verifies Stripe webhook signatures", () => {
    const usd = convertBdtToCurrency(1200, "USD");
    expect(usd.currency).toBe("USD");
    expect(usd.amount).toBe(10);
    expect(usd.minorUnits).toBe(1000);

    const secret = "whsec_test_123";
    const rawBody = Buffer.from(JSON.stringify({ id: "evt_1" }), "utf8");
    const ts = "1700000000";
    const v1 = crypto
      .createHmac("sha256", secret)
      .update(`${ts}.${rawBody.toString("utf8")}`, "utf8")
      .digest("hex");

    expect(verifyStripeWebhookSignature(rawBody, `t=${ts},v1=${v1}`, secret)).toBe(true);
    expect(verifyStripeWebhookSignature(rawBody, `t=${ts},v1=bad`, secret)).toBe(false);
  });

  it("dispatches WhatsApp and BD SMS download notifications when configured", async () => {
    process.env.WHATSAPP_PHONE_NUMBER_ID = "12345";
    process.env.WHATSAPP_ACCESS_TOKEN = "wa-token";
    process.env.BD_SMS_GATEWAY_URL = "https://sms.test/api";
    process.env.BD_SMS_API_KEY = "sms-key";

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      text: async () => "ok",
    } as Response);

    const waOk = await sendWhatsAppDownloadDelivery({
      toPhone: "01711223344",
      customerName: "Tariq",
      orderNumber: "ORD-10",
      locale: "en",
      downloadUrls: ["https://store.test/dl/1"],
    });
    const smsOk = await sendBdSmsDownloadDelivery({
      toPhone: "01711223344",
      customerName: "Tariq",
      orderNumber: "ORD-10",
      locale: "en",
      downloadUrls: ["https://store.test/dl/1"],
    });

    expect(waOk).toBe(true);
    expect(smsOk).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("computes blended ROAS, UTM attribution, coupon ROI, and bundle breakdown", async () => {
    vi.mocked(OrderModel.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          {
            orderNumber: "ORD-1",
            subtotalAmount: 2000,
            discountAmount: 200,
            totalAmount: 1800,
            couponCode: "SAVE10",
            items: [{ price: 1800, isBundle: true }],
            trackingMeta: { sessionId: "sess-1" },
          },
          {
            orderNumber: "ORD-2",
            subtotalAmount: 1200,
            discountAmount: 0,
            totalAmount: 1200,
            couponCode: null,
            items: [{ price: 1200, isBundle: false }],
            trackingMeta: { sessionId: "sess-2" },
          },
        ]),
      }),
    } as never);

    vi.mocked(TrackingEventModel.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue([
            {
              sessionId: "sess-1",
              utmParams: { source: "facebook", campaign: "eid_promo" },
            },
          ]),
        }),
      }),
    } as never);

    const res = await getRoasAttributionAnalytics({ days: 30, adSpendBdt: 1000 });

    expect(res.summary.totalPaidOrders).toBe(2);
    expect(res.summary.totalRevenueBdt).toBe(3000);
    expect(res.summary.blendedRoas).toBe(3);
    expect(res.byProductType.bundle).toEqual({ units: 1, revenueBdt: 1800 });
    expect(res.byProductType.single).toEqual({ units: 1, revenueBdt: 1200 });
    expect(res.byCoupon[0]).toEqual({
      couponCode: "SAVE10",
      orders: 1,
      grossRevenueBdt: 2000,
      discountBdt: 200,
      netRevenueBdt: 1800,
    });
    expect(res.byCampaign[0]).toEqual({
      utmSource: "facebook",
      utmCampaign: "eid_promo",
      orders: 1,
      revenueBdt: 1800,
    });
  });
});
