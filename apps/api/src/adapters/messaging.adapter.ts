import { logger } from "../config/logger";
import type { Locale } from "@digital-product/shared";

export interface MessagingDeliveryParams {
  toPhone: string;
  customerName: string;
  orderNumber: string;
  locale: Locale;
  downloadUrls: string[];
}

function normalizePhoneForWhatsApp(bdPhone: string): string {
  const digits = bdPhone.replace(/\D/g, "");
  if (digits.startsWith("880")) return digits;
  if (digits.startsWith("0")) return `88${digits}`;
  return digits;
}

export async function sendWhatsAppDownloadDelivery(
  params: MessagingDeliveryParams
): Promise<boolean> {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  if (!phoneNumberId || !accessToken || params.downloadUrls.length === 0) {
    return false;
  }

  const recipient = normalizePhoneForWhatsApp(params.toPhone);
  const linksText = params.downloadUrls.slice(0, 3).join("\n");
  const bodyText =
    params.locale === "bn"
      ? `প্রিয় ${params.customerName}, আপনার অর্ডার #${params.orderNumber} সফলভাবে নিশ্চিত হয়েছে। ডাউনলোড লিংক:\n${linksText}`
      : `Hi ${params.customerName}, your order #${params.orderNumber} is confirmed! Download link(s):\n${linksText}`;

  const res = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: recipient,
      type: "text",
      text: { body: bodyText },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    logger.warn("WhatsApp delivery failed", { status: res.status, errText });
    return false;
  }

  return true;
}

export async function sendBdSmsDownloadDelivery(
  params: MessagingDeliveryParams
): Promise<boolean> {
  const smsApiUrl = process.env.BD_SMS_GATEWAY_URL;
  const smsApiKey = process.env.BD_SMS_API_KEY;
  const senderId = process.env.BD_SMS_SENDER_ID || "DigitalStore";
  if (!smsApiUrl || !smsApiKey || params.downloadUrls.length === 0) {
    return false;
  }

  const primaryUrl = params.downloadUrls[0];
  const message =
    params.locale === "bn"
      ? `Order #${params.orderNumber} confirmed. Download: ${primaryUrl}`
      : `Order #${params.orderNumber} confirmed! Download: ${primaryUrl}`;

  const res = await fetch(smsApiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: smsApiKey,
      senderid: senderId,
      number: normalizePhoneForWhatsApp(params.toPhone),
      message,
    }),
  });

  if (!res.ok) {
    logger.warn("BD SMS delivery failed", { status: res.status });
    return false;
  }

  return true;
}

export async function dispatchOrderMessagingSideEffects(
  params: MessagingDeliveryParams
): Promise<void> {
  try {
    await Promise.allSettled([
      sendWhatsAppDownloadDelivery(params),
      sendBdSmsDownloadDelivery(params),
    ]);
  } catch (err) {
    logger.warn("Order messaging side effects encountered an error", {
      orderNumber: params.orderNumber,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
