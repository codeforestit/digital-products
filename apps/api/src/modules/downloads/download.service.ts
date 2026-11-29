import { ERROR_CODES, type AdminRole } from "@digital-product/shared";
import { createPresignedDownloadUrl } from "../../adapters/r2.adapter";
import { ProductModel } from "../catalog/product.model";
import { OrderModel } from "../orders/order.model";
import { IntegrationSettingModel } from "../settings/integrationSetting.model";
import { recordAuditLog } from "../settings/audit.service";
import { enqueueEmailJob } from "../../queues/queue.producer";
import { generateRandomToken, hashToken } from "../../utils/crypto";
import {
  ConflictError,
  ForbiddenError,
  GoneError,
  NotFoundError,
  ServiceUnavailableError,
} from "../../utils/errors";
import { DownloadTokenModel, type IDownloadToken } from "./downloadToken.model";

export interface DownloadActor {
  actorId: string;
  actorRole: AdminRole;
  ip?: string | null;
}

export async function resolveSecureDownload(rawToken: string) {
  const tokenHash = hashToken(rawToken);
  const token = await DownloadTokenModel.findOne({ tokenHash }).lean<IDownloadToken>();

  if (!token) {
    throw new NotFoundError("Download link not found");
  }

  if (token.isRevoked) {
    throw new GoneError(ERROR_CODES.DOWNLOAD_TOKEN_REVOKED, "Download link has been revoked");
  }

  if (new Date(token.expiresAt).getTime() <= Date.now()) {
    throw new GoneError(ERROR_CODES.DOWNLOAD_TOKEN_EXPIRED, "Download link has expired");
  }

  if (token.downloadCount >= token.maxDownloads) {
    throw new GoneError(ERROR_CODES.DOWNLOAD_LIMIT_REACHED, "Maximum download limit reached");
  }

  const order = await OrderModel.findById(token.orderId).select("paymentStatus").lean();
  if (!order || order.paymentStatus !== "paid") {
    throw new ForbiddenError(
      ERROR_CODES.INVALID_ORDER_ACCESS_TOKEN,
      "Order payment is not verified"
    );
  }

  const product = await ProductModel.findById(token.productId).select("slug fileKey").lean();
  if (!product || !product.fileKey) {
    throw new ServiceUnavailableError("Digital file is temporarily unavailable");
  }

  // Generate R2 pre-signed URL FIRST so NoSuchKey throws 503 before incrementing downloadCount
  const downloadUrl = await createPresignedDownloadUrl(product.fileKey, product.slug);

  const updated = await DownloadTokenModel.findOneAndUpdate(
    {
      _id: token._id,
      isRevoked: false,
      downloadCount: { $lt: token.maxDownloads },
    },
    { $inc: { downloadCount: 1 } },
    { new: true }
  ).lean();

  if (!updated) {
    throw new GoneError(ERROR_CODES.DOWNLOAD_LIMIT_REACHED, "Maximum download limit reached");
  }

  return {
    downloadUrl,
    expiresInSeconds: 300,
    remainingDownloads: Math.max(0, updated.maxDownloads - updated.downloadCount),
  };
}

export async function regenerateDownloadToken(tokenId: string, actor: DownloadActor) {
  const existing = await DownloadTokenModel.findById(tokenId);
  if (!existing) {
    throw new NotFoundError("Download token not found");
  }

  const order = await OrderModel.findById(existing.orderId).lean();
  if (!order || order.paymentStatus !== "paid") {
    throw new ConflictError(
      ERROR_CODES.ORDER_ALREADY_PROCESSED,
      "Can only regenerate tokens for paid orders"
    );
  }

  existing.isRevoked = true;
  existing.regenerationStatus = "approved";
  await existing.save();

  const settings = await IntegrationSettingModel.findOne({})
    .select("defaultDownloadExpiryHours defaultMaxDownloads")
    .lean();

  const expiryHours = settings?.defaultDownloadExpiryHours ?? 48;
  const maxDownloads = settings?.defaultMaxDownloads ?? 5;
  const rawToken = generateRandomToken(32);
  const expiresAt = new Date(Date.now() + expiryHours * 60 * 60 * 1000);

  const freshToken = await DownloadTokenModel.create({
    orderId: existing.orderId,
    productId: existing.productId,
    tokenHash: hashToken(rawToken),
    expiresAt,
    maxDownloads,
    downloadCount: 0,
    isRevoked: false,
    regenerationStatus: "none",
  });

  await enqueueEmailJob({
    triggerKey: "link_regenerated",
    recipientEmail: order.customerEmail,
    locale: order.locale,
    orderId: String(order._id),
    mergeVariables: {
      customerName: order.customerName,
      orderNumber: order.orderNumber,
      downloadLink: `${process.env.NEXT_PUBLIC_APP_URL || ""}/api/v1/downloads/${rawToken}`,
      expiresAt: expiresAt.toISOString(),
    },
  });

  await recordAuditLog({
    actorId: actor.actorId,
    actorRole: actor.actorRole,
    action: "TOKEN_REGENERATED",
    targetType: "downloadToken",
    targetId: String(freshToken._id),
    metadata: { replacedTokenId: tokenId, orderId: String(order._id) },
    ip: actor.ip ?? null,
  });

  return {
    tokenId: String(freshToken._id),
    downloadUrl: `/api/v1/downloads/${rawToken}`,
    expiresAt,
    maxDownloads,
  };
}

export async function revokeDownloadToken(tokenId: string, actor: DownloadActor): Promise<void> {
  const updated = await DownloadTokenModel.findByIdAndUpdate(
    tokenId,
    { $set: { isRevoked: true } },
    { new: true }
  ).lean();

  if (!updated) {
    throw new NotFoundError("Download token not found");
  }

  await recordAuditLog({
    actorId: actor.actorId,
    actorRole: actor.actorRole,
    action: "TOKEN_REVOKED",
    targetType: "downloadToken",
    targetId: tokenId,
    metadata: { orderId: String(updated.orderId) },
    ip: actor.ip ?? null,
  });
}
