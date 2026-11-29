"use client";

import type { TrackingEventName } from "@digital-product/shared";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

export function generateEventId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `evt_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function getUtmParamsFromUrl() {
  if (typeof window === "undefined") return undefined;
  const params = new URLSearchParams(window.location.search);
  const utm = {
    source: params.get("utm_source") || undefined,
    medium: params.get("utm_medium") || undefined,
    campaign: params.get("utm_campaign") || undefined,
    term: params.get("utm_term") || undefined,
    content: params.get("utm_content") || undefined,
  };
  return Object.values(utm).some(Boolean) ? utm : undefined;
}

/**
 * Fires matching event_id UUIDs to both Browser Meta Pixel (fbq) and Express.js /api/v1/track (CAPI)
 */
export async function trackEvent(params: {
  eventName: TrackingEventName;
  eventId?: string;
  productId?: string;
  landingPageId?: string;
  orderId?: string;
  value?: number;
}): Promise<string> {
  const eventId = params.eventId || generateEventId();

  if (typeof window !== "undefined" && typeof window.fbq === "function") {
    window.fbq(
      "track",
      params.eventName,
      {
        ...(params.value !== undefined ? { value: params.value, currency: "BDT" } : {}),
        ...(params.productId ? { content_ids: [params.productId], content_type: "product" } : {}),
      },
      { eventID: eventId }
    );
  }

  try {
    const fbclid =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("fbclid")
        : null;
    const qs = fbclid ? `?fbclid=${encodeURIComponent(fbclid)}` : "";

    await fetch(`/api/v1/track${qs}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        eventName: params.eventName,
        eventId,
        productId: params.productId,
        landingPageId: params.landingPageId,
        orderId: params.orderId,
        utmParams: getUtmParamsFromUrl(),
      }),
    });
  } catch {
    // Never block storefront UX on analytics failures
  }

  return eventId;
}
