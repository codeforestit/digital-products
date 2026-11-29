import crypto from "node:crypto";
import { env } from "../config/env";
import { BadGatewayError } from "../utils/errors";

export interface UddoktaPayConfig {
  apiKey: string;
  baseUrl: string;
}

export function verifyUddoktaPaySignature(
  receivedApiKey: string | undefined,
  expectedApiKey: string
): boolean {
  if (!receivedApiKey || !expectedApiKey) return false;
  const a = Buffer.from(receivedApiKey, "utf8");
  const b = Buffer.from(expectedApiKey, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function createUddoktaPaySession(
  params: {
    orderNumber: string;
    orderAccessToken: string;
    amount: number;
    customerName: string;
    customerEmail: string;
    locale: "en" | "bn";
  },
  config: UddoktaPayConfig
): Promise<string> {
  const baseUrl = config.baseUrl.replace(/\/$/, "");
  const appUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");

  const res = await fetch(`${baseUrl}/api/checkout-v2`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "RT-UDDOKTAPAY-API-KEY": config.apiKey,
    },
    body: JSON.stringify({
      full_name: params.customerName,
      email: params.customerEmail,
      amount: String(params.amount),
      metadata: { orderNumber: params.orderNumber },
      redirect_url: `${appUrl}/${params.locale}/order-confirmation/${params.orderNumber}?accessToken=${params.orderAccessToken}`,
      return_type: "GET",
      cancel_url: `${appUrl}/${params.locale}/checkout?cancelled=${params.orderNumber}`,
      webhook_url: `${appUrl}/api/webhooks/payments/uddoktapay`,
    }),
  });

  if (!res.ok) {
    throw new BadGatewayError("Failed to initialize UddoktaPay checkout session");
  }

  const json = (await res.json()) as { status?: boolean; payment_url?: string; message?: string };
  if (!json.payment_url) {
    throw new BadGatewayError(json.message || "UddoktaPay did not return a payment_url");
  }

  return json.payment_url;
}

export async function verifyUddoktaPayPayment(
  invoiceId: string,
  config: UddoktaPayConfig
): Promise<{ status: string; amount: number; metadata?: { orderNumber?: string } }> {
  const baseUrl = config.baseUrl.replace(/\/$/, "");

  let res: globalThis.Response;
  try {
    res = await fetch(`${baseUrl}/api/verify-payment`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "RT-UDDOKTAPAY-API-KEY": config.apiKey,
      },
      body: JSON.stringify({ invoice_id: invoiceId }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new BadGatewayError("UddoktaPay verification API timed out");
  }

  if (!res.ok) {
    throw new BadGatewayError(`UddoktaPay verification returned ${res.status}`);
  }

  const json = (await res.json()) as {
    status?: string;
    amount?: string | number;
    metadata?: { orderNumber?: string };
  };

  return {
    status: json.status || "ERROR",
    amount: Number(json.amount || 0),
    metadata: json.metadata,
  };
}
