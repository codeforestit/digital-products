import type { ClientSession, Types } from "mongoose";
import { ProductModel } from "../catalog/product.model";
import { DownloadTokenModel } from "./downloadToken.model";
import { generateRandomToken, hashToken } from "../../utils/crypto";

export interface GeneratedTokenLink {
  productId: string;
  rawToken: string;
  expiresAt: Date;
  maxDownloads: number;
}

/**
 * Expands bundle items into individual single-product download tokens and persists them.
 */
export async function issueDownloadTokensForOrder(params: {
  orderId: Types.ObjectId | string;
  items: Array<{ productId: Types.ObjectId | string; isBundle: boolean }>;
  expiryHours?: number;
  maxDownloads?: number;
  session: ClientSession;
}): Promise<GeneratedTokenLink[]> {
  const singleProductIds = new Set<string>();
  const bundleIds: string[] = [];

  for (const item of params.items) {
    if (item.isBundle) {
      bundleIds.push(String(item.productId));
    } else {
      singleProductIds.add(String(item.productId));
    }
  }

  if (bundleIds.length > 0) {
    const bundles = await ProductModel.find({ _id: { $in: bundleIds } })
      .select("bundleProductIds")
      .session(params.session)
      .lean();
    for (const bundle of bundles) {
      for (const childId of bundle.bundleProductIds) {
        singleProductIds.add(String(childId));
      }
    }
  }

  const expiryHours = params.expiryHours ?? 48;
  const maxDownloads = params.maxDownloads ?? 5;
  const expiresAt = new Date(Date.now() + expiryHours * 60 * 60 * 1000);

  const docsToInsert: Array<Record<string, unknown>> = [];
  const generatedLinks: GeneratedTokenLink[] = [];

  for (const productId of singleProductIds) {
    const rawToken = generateRandomToken(32);
    docsToInsert.push({
      orderId: params.orderId,
      productId,
      tokenHash: hashToken(rawToken),
      expiresAt,
      maxDownloads,
      downloadCount: 0,
      isRevoked: false,
      regenerationStatus: "none",
    });
    generatedLinks.push({ productId, rawToken, expiresAt, maxDownloads });
  }

  if (docsToInsert.length > 0) {
    await DownloadTokenModel.insertMany(docsToInsert, { session: params.session });
  }

  return generatedLinks;
}
