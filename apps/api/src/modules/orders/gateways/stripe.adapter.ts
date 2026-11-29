import crypto from "node:crypto";
import { BadGatewayError } from "../../../utils/errors";

export type SupportedCurrency = "BDT" | "USD" | "EUR" | "GBP";

const DEFAULT_BDT_RATES: Record<SupportedCurrency, number> = {
  BDT: 1,
  USD: 1 / 120,
  EUR: 1 / 130,
  GBP: 1 / 150,
};

export function convertBdtToCurrency(
  bdtAmount: number,
  currency: SupportedCurrency,
  rates: Partial<Record<SupportedCurrency, number>> = {}
): { currency: SupportedCurrency; amount: number; minorUnits: number } {
  const rate = rates[currency] ?? DEFAULT_BDT_RATES[currency];
  const converted = Math.round(bdtAmount * rate * 100) / 100;
  return {
    currency,
    amount: converted,
    minorUnits: Math.round(converted * 100),
  };
}

export async function createStripeCheckoutSession(
  params: {
    orderNumber: string;
    orderAccessToken: string;
    customerEmail: string;
    bdtAmount: number;
    currency: Exclude<SupportedCurrency, "BDT">;
    successUrl: string;
    cancelUrl: string;
  },
  secretKey: string
): Promise<{ sessionId: string; checkoutUrl: string }> {
  const converted = convertBdtToCurrency(params.bdtAmount, params.currency);

  const body = new URLSearchParams({
    mode: "payment",
    customer_email: params.customerEmail,
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    "metadata[orderNumber]": params.orderNumber,
    "metadata[orderAccessToken]": params.orderAccessToken,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": params.currency.toLowerCase(),
    "line_items[0][price_data][unit_amount]": String(Math.max(50, converted.minorUnits)),
    "line_items[0][price_data][product_data][name]": `Order #${params.orderNumber}`,
  });

  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  const data = (await res.json()) as {
    id?: string;
    url?: string;
    error?: { message?: string };
  };

  if (!res.ok || !data.id || !data.url) {
    throw new BadGatewayError(data.error?.message || "Stripe checkout session failed");
  }

  return { sessionId: data.id, checkoutUrl: data.url };
}

export function verifyStripeWebhookSignature(
  rawBody: Buffer,
  signatureHeader: string | undefined,
  webhookSecret: string
): boolean {
  if (!signatureHeader || !webhookSecret) return false;

  const parts = Object.fromEntries(
    signatureHeader.split(",").map((kv) => {
      const [k, v] = kv.split("=");
      return [k?.trim(), v?.trim()];
    })
  );

  const timestamp = parts.t;
  const v1Signature = parts.v1;
  if (!timestamp || !v1Signature) return false;

  const signedPayload = `${timestamp}.${rawBody.toString("utf8")}`;
  const expected = crypto
    .createHmac("sha256", webhookSecret)
    .update(signedPayload, "utf8")
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(v1Signature, "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;

  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}
