import crypto from "node:crypto";
import type { Request, Response } from "express";
import type { TrackEventInput } from "@digital-product/shared";
import { env } from "../../config/env";
import { enqueueCapiJob } from "../../queues/queue.producer";
import { TrackingEventModel } from "./trackingEvent.model";

const BOT_UA_REGEX = /bot|crawler|spider|headless|curl|wget|python-requests|slurp|bingpreview/i;
const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

export function isBotUserAgent(ua?: string): boolean {
  if (!ua) return false;
  return BOT_UA_REGEX.test(ua);
}

export async function ingestTrackEvent(
  req: Request,
  res: Response,
  input: TrackEventInput
): Promise<{ tracked: boolean; filtered?: boolean }> {
  const userAgent = req.header("user-agent") || "";
  if (isBotUserAgent(userAgent)) {
    return { tracked: true, filtered: true };
  }

  const cookieOpts = {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax" as const,
    maxAge: ONE_YEAR_MS,
    path: "/",
  };

  let sessionId = req.cookies?._fpt_id as string | undefined;
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    res.cookie("_fpt_id", sessionId, cookieOpts);
  }

  let fbp = req.cookies?._fbp as string | undefined;
  if (!fbp) {
    fbp = `fb.1.${Date.now()}.${Math.floor(1000000000 + Math.random() * 9000000000)}`;
    res.cookie("_fbp", fbp, cookieOpts);
  }

  let fbc = req.cookies?._fbc as string | undefined;
  const fbclid = typeof req.query.fbclid === "string" ? req.query.fbclid : undefined;
  if (!fbc && fbclid) {
    fbc = `fb.1.${Date.now()}.${fbclid}`;
    res.cookie("_fbc", fbc, cookieOpts);
  }

  const clientIp = req.ip || req.socket.remoteAddress || null;

  const doc = await TrackingEventModel.create({
    eventName: input.eventName,
    eventId: input.eventId,
    sessionId,
    productId: input.productId ?? null,
    landingPageId: input.landingPageId ?? null,
    orderId: input.orderId ?? null,
    utmParams: input.utmParams ?? null,
    fbp,
    fbc: fbc ?? null,
    clientIp,
    userAgent,
    capiStatus: "pending",
  });

  await enqueueCapiJob({
    trackingEventId: String(doc._id),
    eventName: input.eventName,
    eventId: input.eventId,
    orderId: input.orderId ?? null,
    fbp,
    fbc: fbc ?? null,
    clientIp,
    userAgent,
  });

  return { tracked: true };
}
