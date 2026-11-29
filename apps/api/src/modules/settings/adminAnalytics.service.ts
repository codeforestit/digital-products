import { Queue } from "bullmq";
import type { AdminRole } from "@digital-product/shared";
import { getRedisClient } from "../../config/redis";
import { encryptSecret } from "../../utils/crypto";
import { NotFoundError, ValidationError } from "../../utils/errors";
import { ProductModel } from "../catalog/product.model";
import { CustomerModel } from "../auth/customer.model";
import { OrderModel } from "../orders/order.model";
import { CouponModel } from "../coupons/coupon.model";
import { EmailLogModel } from "../emails/emailLog.model";
import { TrackingEventModel } from "../tracking/trackingEvent.model";
import { CapiEventLogModel } from "../tracking/capiEventLog.model";
import { IntegrationSettingModel } from "./integrationSetting.model";
import { recordAuditLog } from "./audit.service";

export async function getDashboardKpis(query: { from?: string; to?: string }) {
  const dateFilter: Record<string, Date> = {};
  if (query.from) dateFilter.$gte = new Date(query.from);
  if (query.to) dateFilter.$lte = new Date(query.to);

  const matchOrderTime = Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {};

  const [
    totalProducts,
    totalCustomers,
    totalOrders,
    pendingVerifications,
    completedOrders,
    revenueAgg,
    couponAgg,
    emailSentCount,
    emailFailedCount,
    capiSentCount,
    capiFailedCount,
  ] = await Promise.all([
    ProductModel.countDocuments({ isActive: true }),
    CustomerModel.countDocuments({}),
    OrderModel.countDocuments(matchOrderTime),
    OrderModel.countDocuments({ paymentStatus: "pending_verification" }),
    OrderModel.countDocuments({ ...matchOrderTime, orderStatus: "completed" }),
    OrderModel.aggregate([
      { $match: { ...matchOrderTime, paymentStatus: "paid" } },
      { $group: { _id: null, totalRevenue: { $sum: "$totalAmount" } } },
    ]),
    CouponModel.aggregate([{ $group: { _id: null, totalRedemptions: { $sum: "$usedCount" } } }]),
    EmailLogModel.countDocuments({ status: "sent" }),
    EmailLogModel.countDocuments({ status: { $in: ["failed", "bounced"] } }),
    CapiEventLogModel.countDocuments({ status: "sent" }),
    CapiEventLogModel.countDocuments({ status: "failed" }),
  ]);

  return {
    totalProducts,
    totalCustomers,
    totalOrders,
    pendingVerifications,
    completedOrders,
    totalRevenue: (revenueAgg[0]?.totalRevenue as number | undefined) ?? 0,
    totalCouponRedemptions: (couponAgg[0]?.totalRedemptions as number | undefined) ?? 0,
    emailHealth: { sent: emailSentCount, failedOrBounced: emailFailedCount },
    capiHealth: { sent: capiSentCount, failed: capiFailedCount },
  };
}

export async function getTrackingFunnel(query: { from?: string; to?: string }) {
  const match: Record<string, unknown> = {};
  if (query.from || query.to) {
    match.createdAt = {
      ...(query.from ? { $gte: new Date(query.from) } : {}),
      ...(query.to ? { $lte: new Date(query.to) } : {}),
    };
  }

  const [funnel, landingPageConversions] = await Promise.all([
    TrackingEventModel.aggregate([
      { $match: match },
      {
        $group: {
          _id: "$eventName",
          uniqueSessions: { $addToSet: "$sessionId" },
          totalEvents: { $sum: 1 },
        },
      },
      {
        $project: {
          eventName: "$_id",
          uniqueUsers: { $size: "$uniqueSessions" },
          totalEvents: 1,
          _id: 0,
        },
      },
    ]),
    TrackingEventModel.aggregate([
      { $match: { ...match, landingPageId: { $ne: null } } },
      {
        $group: {
          _id: { landingPageId: "$landingPageId", eventName: "$eventName" },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  return { funnel, landingPageConversions };
}

export async function listCapiEventLogs(query: {
  status?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(100, Math.max(1, query.limit ?? 20));
  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;

  const [items, total] = await Promise.all([
    CapiEventLogModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    CapiEventLogModel.countDocuments(filter),
  ]);

  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function retryDlqJob(params: {
  jobId: string;
  queue: "email" | "capi";
  actorId: string;
  actorRole: AdminRole;
  ip?: string | null;
}) {
  const queueName = params.queue === "email" ? "email-dispatch" : "capi-dispatch";
  const q = new Queue(queueName, { connection: getRedisClient() as never });

  try {
    const job = await q.getJob(params.jobId);
    if (!job) {
      throw new NotFoundError(`Job ${params.jobId} not found in ${queueName}`);
    }
    await job.retry();
  } finally {
    await q.close();
  }

  await recordAuditLog({
    actorId: params.actorId,
    actorRole: params.actorRole,
    action: "DLQ_JOB_RETRIED",
    targetType: "queueJob",
    targetId: params.jobId,
    metadata: { queue: params.queue },
    ip: params.ip ?? null,
  });

  return { retried: true, jobId: params.jobId, queue: params.queue };
}

export async function getMaskedIntegrationSettings() {
  const doc = await IntegrationSettingModel.findOne({}).lean();
  if (!doc) {
    throw new NotFoundError("Integration settings not initialized");
  }

  const providers = (doc.paymentProviders as Record<string, unknown>) ?? {};
  const automated = (providers.automated as Record<string, Record<string, unknown>>) ?? {};
  const uddokta = automated.uddoktapay ?? {};

  return {
    paymentProviders: {
      automated: {
        uddoktapay: {
          isEnabled: Boolean(uddokta.isEnabled),
          baseUrl: (uddokta.baseUrl as string) || "",
          hasApiKey: Boolean(uddokta.apiKeyEncrypted),
        },
      },
      manual: providers.manual ?? {},
    },
    metaPixelId: doc.metaPixelId,
    hasCapiAccessToken: Boolean(doc.capiAccessTokenEncrypted),
    testEventCode: doc.testEventCode,
    isCapiEnabled: doc.isCapiEnabled,
    mailTransport: doc.mailTransport,
    smtpHost: doc.smtpHost,
    smtpPort: doc.smtpPort,
    smtpUser: doc.smtpUser,
    hasSmtpPass: Boolean(doc.smtpPassEncrypted),
    senderName: doc.senderName,
    senderEmail: doc.senderEmail,
    defaultDownloadExpiryHours: doc.defaultDownloadExpiryHours,
    defaultMaxDownloads: doc.defaultMaxDownloads,
    updatedAt: doc.updatedAt,
  };
}

export async function updateIntegrationSettings(
  body: Record<string, unknown>,
  actor: { actorId: string; actorRole: AdminRole; ip?: string | null }
) {
  const existing = await IntegrationSettingModel.findOne({});
  if (!existing) {
    throw new NotFoundError("Integration settings not initialized");
  }

  if (typeof body.metaPixelId === "string" || body.metaPixelId === null) {
    existing.metaPixelId = body.metaPixelId;
  }
  if (typeof body.capiAccessToken === "string" && body.capiAccessToken.trim()) {
    existing.capiAccessTokenEncrypted = encryptSecret(body.capiAccessToken.trim());
  }
  if (typeof body.testEventCode === "string" || body.testEventCode === null) {
    existing.testEventCode = body.testEventCode;
  }
  if (typeof body.isCapiEnabled === "boolean") {
    existing.isCapiEnabled = body.isCapiEnabled;
  }
  if (body.mailTransport === "ses" || body.mailTransport === "smtp" || body.mailTransport === "postmark") {
    existing.mailTransport = body.mailTransport;
  }
  if (typeof body.smtpHost === "string" || body.smtpHost === null) existing.smtpHost = body.smtpHost;
  if (typeof body.smtpPort === "number" || body.smtpPort === null) existing.smtpPort = body.smtpPort;
  if (typeof body.smtpUser === "string" || body.smtpUser === null) existing.smtpUser = body.smtpUser;
  if (typeof body.smtpPass === "string" && body.smtpPass.trim()) {
    existing.smtpPassEncrypted = encryptSecret(body.smtpPass.trim());
  }
  if (typeof body.senderName === "string" || body.senderName === null) {
    existing.senderName = body.senderName;
  }
  if (typeof body.senderEmail === "string" || body.senderEmail === null) {
    existing.senderEmail = body.senderEmail;
  }
  if (typeof body.defaultDownloadExpiryHours === "number") {
    if (body.defaultDownloadExpiryHours < 1) {
      throw new ValidationError("defaultDownloadExpiryHours must be >= 1");
    }
    existing.defaultDownloadExpiryHours = body.defaultDownloadExpiryHours;
  }
  if (typeof body.defaultMaxDownloads === "number") {
    if (body.defaultMaxDownloads < 1) {
      throw new ValidationError("defaultMaxDownloads must be >= 1");
    }
    existing.defaultMaxDownloads = body.defaultMaxDownloads;
  }

  if (body.paymentProviders && typeof body.paymentProviders === "object") {
    const nextProviders = { ...(existing.paymentProviders ?? {}), ...(body.paymentProviders as Record<string, unknown>) };
    const automated = (nextProviders.automated as Record<string, Record<string, unknown>>) ?? {};
    if (automated.uddoktapay && typeof automated.uddoktapay.apiKey === "string" && automated.uddoktapay.apiKey.trim()) {
      automated.uddoktapay.apiKeyEncrypted = encryptSecret(automated.uddoktapay.apiKey.trim());
      delete automated.uddoktapay.apiKey;
    }
    existing.paymentProviders = nextProviders;
    existing.markModified("paymentProviders");
  }

  await existing.save();

  await recordAuditLog({
    actorId: actor.actorId,
    actorRole: actor.actorRole,
    action: "SETTINGS_UPDATED",
    targetType: "integrationSettings",
    targetId: String(existing._id),
    metadata: { updatedKeys: Object.keys(body) },
    ip: actor.ip ?? null,
  });

  return getMaskedIntegrationSettings();
}
