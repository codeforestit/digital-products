import { Types } from "mongoose";
import type { AdminRole, Locale } from "@digital-product/shared";
import { AbandonedCheckoutModel } from "../orders/abandonedCheckout.model";
import { OrderModel } from "../orders/order.model";
import { ProductModel } from "../catalog/product.model";
import { recordAuditLog } from "../settings/audit.service";
import { enqueueEmailJob, enqueueLifecycleJob } from "../../queues/queue.producer";
import { generateRandomToken } from "../../utils/crypto";
import { NotFoundError, ValidationError } from "../../utils/errors";
import { processEmailJob } from "./email.service";

const ABANDONED_DEBOUNCE_MS = 60 * 60 * 1000;
const ABANDONED_DELAY_MS = 45 * 60 * 1000;

export async function captureAbandonedCheckout(input: {
  customerEmail: string;
  customerName?: string | null;
  locale?: Locale;
  productIds: string[];
}) {
  const email = input.customerEmail.trim().toLowerCase();
  const uniqueIds = Array.from(new Set(input.productIds)).filter((id) => Types.ObjectId.isValid(id));
  if (uniqueIds.length === 0) {
    throw new ValidationError("At least one valid productId is required");
  }

  const products = await ProductModel.find({ _id: { $in: uniqueIds }, isActive: true })
    .select("title titleBn price discountPrice")
    .lean();

  if (products.length === 0) {
    throw new ValidationError("No active products found for abandoned checkout");
  }

  const items = products.map((p) => ({
    productId: p._id,
    title: input.locale === "bn" && p.titleBn ? p.titleBn : p.title,
    price: p.discountPrice ?? p.price,
  }));
  const totalAmount = items.reduce((sum, item) => sum + item.price, 0);

  const recentCutoff = new Date(Date.now() - ABANDONED_DEBOUNCE_MS);
  const existing = await AbandonedCheckoutModel.findOne({
    customerEmail: email,
    recoveredOrderId: null,
    reminderSent: false,
    createdAt: { $gte: recentCutoff },
  });

  if (existing) {
    existing.customerName = input.customerName ?? existing.customerName;
    existing.locale = input.locale ?? existing.locale;
    existing.items = items;
    existing.totalAmount = totalAmount;
    await existing.save();

    return {
      id: existing._id.toString(),
      debounced: true,
    };
  }

  const doc = await AbandonedCheckoutModel.create({
    customerEmail: email,
    customerName: input.customerName ?? null,
    locale: input.locale ?? "en",
    items,
    totalAmount,
    recoveryToken: generateRandomToken(24),
    reminderSent: false,
    recoveredOrderId: null,
  });

  await enqueueLifecycleJob(
    "abandoned-checkout-check",
    { abandonedCheckoutId: doc._id.toString() },
    ABANDONED_DELAY_MS
  );

  return {
    id: doc._id.toString(),
    debounced: false,
  };
}

export async function markAbandonedCheckoutsRecovered(
  customerEmail: string,
  orderId: Types.ObjectId | string
): Promise<void> {
  await AbandonedCheckoutModel.updateMany(
    { customerEmail: customerEmail.trim().toLowerCase(), recoveredOrderId: null },
    { $set: { recoveredOrderId: orderId } }
  );
}

export async function processAbandonedCheckoutJob(payload: {
  abandonedCheckoutId: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const doc = await AbandonedCheckoutModel.findById(payload.abandonedCheckoutId);
  if (!doc) {
    return { sent: false, reason: "not_found" };
  }
  if (doc.recoveredOrderId) {
    return { sent: false, reason: "already_recovered" };
  }
  if (doc.reminderSent) {
    return { sent: false, reason: "already_sent" };
  }

  const newerOrder = await OrderModel.findOne({
    customerEmail: doc.customerEmail,
    createdAt: { $gte: doc.createdAt },
    orderStatus: { $ne: "cancelled" },
  })
    .select("_id")
    .lean();

  if (newerOrder) {
    doc.recoveredOrderId = newerOrder._id as Types.ObjectId;
    await doc.save();
    return { sent: false, reason: "order_placed" };
  }

  doc.reminderSent = true;
  await doc.save();

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  await processEmailJob({
    triggerKey: "abandoned_checkout",
    recipientEmail: doc.customerEmail,
    locale: doc.locale,
    mergeVariables: {
      customerName: doc.customerName || "Customer",
      totalAmount: doc.totalAmount,
      recoveryUrl: `${appUrl}/${doc.locale}/checkout?recovery=${doc.recoveryToken}`,
      items: doc.items,
    },
  });

  return { sent: true };
}

export async function processPostPurchaseCrossSellJob(payload: {
  orderId: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const order = await OrderModel.findById(payload.orderId).lean();
  if (!order || order.paymentStatus !== "paid") {
    return { sent: false, reason: "order_not_paid" };
  }

  const purchasedIds = order.items.map((i) => i.productId);
  const purchasedProducts = await ProductModel.find({ _id: { $in: purchasedIds } })
    .select("crossSellProductIds category")
    .lean();

  const explicitCrossSellIds = Array.from(
    new Set(
      purchasedProducts.flatMap((p) =>
        (p.crossSellProductIds ?? []).map((id) => id.toString())
      )
    )
  ).filter((id) => !purchasedIds.some((pid) => pid.toString() === id));

  let recommendations =
    explicitCrossSellIds.length > 0
      ? await ProductModel.find({
          _id: { $in: explicitCrossSellIds },
          isActive: true,
        })
          .select("title titleBn slug price discountPrice")
          .limit(4)
          .lean()
      : [];

  // Same-category fallback when explicit crossSellProductIds yield none
  if (recommendations.length === 0) {
    const categories = Array.from(new Set(purchasedProducts.map((p) => p.category)));
    if (categories.length > 0) {
      recommendations = await ProductModel.find({
        _id: { $nin: purchasedIds },
        category: { $in: categories },
        isActive: true,
      })
        .select("title titleBn slug price discountPrice")
        .limit(4)
        .lean();
    }
  }

  if (recommendations.length === 0) {
    return { sent: false, reason: "no_recommendations" };
  }

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  await processEmailJob({
    triggerKey: "post_purchase_cross_sell",
    recipientEmail: order.customerEmail,
    locale: order.locale,
    orderId: String(order._id),
    mergeVariables: {
      customerName: order.customerName,
      orderNumber: order.orderNumber,
      recommendations: recommendations.map((r) => ({
        title: order.locale === "bn" && r.titleBn ? r.titleBn : r.title,
        price: r.discountPrice ?? r.price,
        url: `${appUrl}/${order.locale}/products/${r.slug}`,
      })),
    },
  });

  return { sent: true };
}

export async function notifyProductBuyers(params: {
  productId: string;
  version?: string;
  changelog: string;
  changelogBn?: string;
  actor: { actorId: string; actorRole: AdminRole; ip?: string | null };
}) {
  if (!Types.ObjectId.isValid(params.productId)) {
    throw new ValidationError("Invalid product ID");
  }

  const product = await ProductModel.findById(params.productId).lean();
  if (!product) {
    throw new NotFoundError("Product not found");
  }

  // Find parent bundles that include this product (database.md Section 6.3)
  const parentBundles = await ProductModel.find({
    productType: "bundle",
    bundleProductIds: product._id,
  })
    .select("_id")
    .lean();

  const targetProductIds = [product._id, ...parentBundles.map((b) => b._id)];

  const paidOrders = await OrderModel.find({
    paymentStatus: "paid",
    "items.productId": { $in: targetProductIds },
  })
    .select("_id customerEmail customerName locale")
    .sort({ createdAt: -1 })
    .lean();

  // Deduplicate buyers by email
  const uniqueBuyers = new Map<
    string,
    { email: string; name: string; locale: Locale; orderId: string }
  >();

  for (const order of paidOrders) {
    const email = order.customerEmail.toLowerCase();
    if (!uniqueBuyers.has(email)) {
      uniqueBuyers.set(email, {
        email,
        name: order.customerName,
        locale: order.locale,
        orderId: String(order._id),
      });
    }
  }

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const versionLabel = params.version?.trim() || product.version;

  for (const buyer of uniqueBuyers.values()) {
    await enqueueEmailJob({
      triggerKey: "product_update",
      recipientEmail: buyer.email,
      locale: buyer.locale,
      orderId: buyer.orderId,
      mergeVariables: {
        customerName: buyer.name,
        productTitle: product.title,
        productTitleBn: product.titleBn || product.title,
        version: versionLabel,
        changelog: params.changelog,
        changelogBn: params.changelogBn || params.changelog,
        accountUrl: `${appUrl}/${buyer.locale}/account`,
      },
    });
  }

  await recordAuditLog({
    actorId: params.actor.actorId,
    actorRole: params.actor.actorRole,
    action: "PRODUCT_UPDATE_NOTIFIED",
    targetType: "product",
    targetId: params.productId,
    metadata: {
      version: versionLabel,
      notifiedCount: uniqueBuyers.size,
      parentBundleCount: parentBundles.length,
    },
    ip: params.actor.ip ?? null,
  });

  return {
    productId: params.productId,
    version: versionLabel,
    notifiedCount: uniqueBuyers.size,
  };
}
