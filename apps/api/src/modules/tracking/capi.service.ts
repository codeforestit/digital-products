import crypto from "node:crypto";
import { UnrecoverableError } from "bullmq";
import { logger } from "../../config/logger";
import { decryptSecret } from "../../utils/crypto";
import { OrderModel } from "../orders/order.model";
import { IntegrationSettingModel } from "../settings/integrationSetting.model";
import { CapiEventLogModel } from "./capiEventLog.model";
import { TrackingEventModel } from "./trackingEvent.model";

export interface CapiJobPayload {
  trackingEventId?: string;
  eventName: string;
  eventId: string;
  orderId?: string | null;
  value?: number;
  currency?: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  customerName?: string | null;
  fbp?: string | null;
  fbc?: string | null;
  clientIp?: string | null;
  userAgent?: string | null;
}

export function sha256Normalized(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function normalizeBdPhoneForMeta(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("880")) return digits;
  if (digits.startsWith("01") && digits.length === 11) return `88${digits}`;
  return digits;
}

export function buildHashedUserData(payload: CapiJobPayload): Record<string, unknown> {
  const userData: Record<string, unknown> = {};

  if (payload.customerEmail) {
    userData.em = [sha256Normalized(payload.customerEmail.trim().toLowerCase())];
  }
  if (payload.customerPhone) {
    userData.ph = [sha256Normalized(normalizeBdPhoneForMeta(payload.customerPhone))];
  }
  if (payload.customerName) {
    const parts = payload.customerName.trim().toLowerCase().split(/\s+/);
    if (parts[0]) userData.fn = [sha256Normalized(parts[0])];
    if (parts.length > 1) {
      userData.ln = [sha256Normalized(parts[parts.length - 1]!)];
    }
  }
  if (payload.fbp) userData.fbp = payload.fbp;
  if (payload.fbc) userData.fbc = payload.fbc;
  if (payload.clientIp) userData.client_ip_address = payload.clientIp;
  if (payload.userAgent) userData.client_user_agent = payload.userAgent;

  return userData;
}

export async function dispatchCapiEvent(payload: CapiJobPayload): Promise<void> {
  const settings = await IntegrationSettingModel.findOne({}).lean();
  if (
    !settings ||
    !settings.isCapiEnabled ||
    !settings.metaPixelId ||
    !settings.capiAccessTokenEncrypted
  ) {
    logger.debug("Meta CAPI disabled or unconfigured; skipping dispatch", {
      eventId: payload.eventId,
    });
    return;
  }

  const accessToken = decryptSecret(settings.capiAccessTokenEncrypted);
  const endpoint = `https://graph.facebook.com/v21.0/${settings.metaPixelId}/events?access_token=${encodeURIComponent(accessToken)}`;

  const eventBody = {
    data: [
      {
        event_name: payload.eventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: payload.eventId,
        action_source: "website",
        user_data: buildHashedUserData(payload),
        ...(payload.value !== undefined
          ? {
              custom_data: {
                currency: payload.currency || "BDT",
                value: payload.value,
              },
            }
          : {}),
      },
    ],
    ...(settings.testEventCode ? { test_event_code: settings.testEventCode } : {}),
  };

  let res: globalThis.Response;
  let resJson: unknown = null;

  try {
    res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(eventBody),
      signal: AbortSignal.timeout(8000),
    });
    resJson = await res.json().catch(() => null);
  } catch (err) {
    await CapiEventLogModel.create({
      eventName: payload.eventName,
      eventId: payload.eventId,
      trackingEventId: payload.trackingEventId ?? null,
      orderId: payload.orderId ?? null,
      status: "failed",
      metaResponse: { error: err instanceof Error ? err.message : String(err) },
    });
    throw err;
  }

  if (res.ok) {
    await Promise.all([
      CapiEventLogModel.create({
        eventName: payload.eventName,
        eventId: payload.eventId,
        trackingEventId: payload.trackingEventId ?? null,
        orderId: payload.orderId ?? null,
        status: "sent",
        metaResponse: resJson,
      }),
      payload.trackingEventId
        ? TrackingEventModel.updateOne(
            { _id: payload.trackingEventId },
            { $set: { capiStatus: "sent" } }
          )
        : Promise.resolve(),
      payload.orderId
        ? OrderModel.updateOne(
            { _id: payload.orderId },
            { $set: { "trackingMeta.capiSent": true } }
          )
        : Promise.resolve(),
    ]);
    return;
  }

  await CapiEventLogModel.create({
    eventName: payload.eventName,
    eventId: payload.eventId,
    trackingEventId: payload.trackingEventId ?? null,
    orderId: payload.orderId ?? null,
    status: "failed",
    metaResponse: { httpStatus: res.status, body: resJson },
  });

  // Halt immediately on 400 / 401 (bad payload or invalid access token)
  if (res.status === 400 || res.status === 401) {
    if (payload.trackingEventId) {
      await TrackingEventModel.updateOne(
        { _id: payload.trackingEventId },
        { $set: { capiStatus: "failed" } }
      );
    }
    logger.error("CRITICAL: Meta CAPI rejected event with 400/401; halting retries", {
      httpStatus: res.status,
      eventId: payload.eventId,
    });
    throw new UnrecoverableError(`Meta CAPI returned ${res.status}`);
  }

  // Retryable 429 / 5xx
  throw new Error(`Meta CAPI transient failure (${res.status})`);
}
