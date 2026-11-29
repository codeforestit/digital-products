import crypto from "node:crypto";
import mongoose from "mongoose";
import {
  BD_PHONE_REGEX,
  ERROR_CODES,
  normalizeBdPhone,
  normalizeTrxId,
  type CreateOrderInput,
  type OrderLookupInput,
} from "@digital-product/shared";
import { ProductModel } from "../catalog/product.model";
import { CouponModel, type ICoupon } from "../coupons/coupon.model";
import {
  calculateCouponDiscount,
  reserveCouponInTx,
  type ProductSnapshotForCoupon,
} from "../coupons/coupon.service";
import { IntegrationSettingModel } from "../settings/integrationSetting.model";
import { TrackingEventModel } from "../tracking/trackingEvent.model";
import { DownloadTokenModel } from "../downloads/downloadToken.model";
import { issueDownloadTokensForOrder, type GeneratedTokenLink } from "../downloads/downloadToken.helper";
import { OrderModel, type IOrder, type IOrderItem } from "./order.model";
import {
  createUddoktaPaySession,
  verifyUddoktaPayPayment,
  verifyUddoktaPaySignature,
  type UddoktaPayConfig,
} from "../../adapters/uddoktapay.adapter";
import {
  enqueueCapiJob,
  enqueueEmailJob,
  enqueueLifecycleJob,
  enqueueOrderExpiry,
} from "../../queues/queue.producer";
import { dispatchOrderMessagingSideEffects } from "../../adapters/messaging.adapter";
import { markAbandonedCheckoutsRecovered } from "../emails/lifecycle.service";
import { decryptSecret, generateRandomToken, hashToken } from "../../utils/crypto";
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../utils/errors";

const MANUAL_EXPIRY_MS = 48 * 60 * 60 * 1000;
const AUTOMATED_EXPIRY_MS = 24 * 60 * 60 * 1000;

function generateOrderNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `ORD-${datePart}-${rand}`;
}

async function getUddoktaPayConfig(): Promise<UddoktaPayConfig> {
  const settings = await IntegrationSettingModel.findOne({}).lean();
  const automated = (settings?.paymentProviders as Record<string, unknown> | undefined)?.automated as
    | Record<string, unknown>
    | undefined;
  const uddokta = automated?.uddoktapay as
    | { isEnabled?: boolean; apiKeyEncrypted?: string; baseUrl?: string }
    | undefined;

  if (!uddokta?.isEnabled || !uddokta.apiKeyEncrypted || !uddokta.baseUrl) {
    throw new ValidationError("UddoktaPay automated gateway is not configured or enabled");
  }

  return {
    apiKey: decryptSecret(uddokta.apiKeyEncrypted),
    baseUrl: uddokta.baseUrl,
  };
}

export async function revalidateCart(productIds: string[]) {
  const uniqueIds = [...new Set(productIds)].filter((id) => /^[0-9a-fA-F]{24}$/.test(id));
  const activeProducts = await ProductModel.find({ _id: { $in: uniqueIds }, isActive: true })
    .select("_id title titleBn slug price discountPrice productType thumbnailUrl isActive")
    .lean();

  const foundIds = new Set(activeProducts.map((p) => String(p._id)));
  const removedIds = uniqueIds.filter((id) => !foundIds.has(id));

  return {
    items: activeProducts.map((p) => ({
      productId: String(p._id),
      title: p.title,
      titleBn: p.titleBn,
      slug: p.slug,
      price: p.price,
      discountPrice: p.discountPrice,
      productType: p.productType,
      thumbnailUrl: p.thumbnailUrl,
      isActive: p.isActive,
    })),
    removedIds,
  };
}

export async function getActivePaymentMethods() {
  const settings = await IntegrationSettingModel.findOne({}).lean();
  const providers = (settings?.paymentProviders as Record<string, unknown> | undefined) ?? {};
  const automatedObj = (providers.automated as Record<string, { isEnabled?: boolean }>) ?? {};
  const manualObj =
    (providers.manual as Record<
      string,
      {
        isEnabled?: boolean;
        accountNumber?: string;
        accountType?: "personal" | "merchant";
        instructions?: string;
        instructionsBn?: string;
      }
    >) ?? {};

  const enabledAutomated = Object.entries(automatedObj)
    .filter(([, cfg]) => Boolean(cfg?.isEnabled))
    .map(([key]) => key);

  const enabledManual = (["bkash", "nagad", "rocket"] as const)
    .filter((ch) => Boolean(manualObj[ch]?.isEnabled))
    .map((ch) => ({
      provider: ch,
      accountNumber: manualObj[ch]?.accountNumber ?? "",
      accountType: manualObj[ch]?.accountType ?? "personal",
      instructions: manualObj[ch]?.instructions ?? "",
      instructionsBn: manualObj[ch]?.instructionsBn ?? "",
      isEnabled: true,
    }));

  return {
    automated: { providers: enabledAutomated },
    manual: enabledManual,
  };
}

export interface CreateOrderContext {
  customerId?: string | null;
  sessionId?: string;
  fbp?: string;
  fbc?: string;
  clientIp?: string;
  userAgent?: string;
}

export async function createOrder(input: CreateOrderInput, context: CreateOrderContext = {}) {
  const requestedIds = [...new Set(input.items.map((i) => i.productId))];
  const dbProducts = await ProductModel.find({ _id: { $in: requestedIds }, isActive: true })
    .select("_id title price discountPrice productType category")
    .lean();

  const productMap = new Map(dbProducts.map((p) => [String(p._id), p]));
  const orderItems: IOrderItem[] = [];
  const couponSnapshots: ProductSnapshotForCoupon[] = [];
  let subtotalAmount = 0;

  for (const item of input.items) {
    const prod = productMap.get(item.productId);
    if (!prod) {
      throw new NotFoundError(`Product ${item.productId} not found or inactive`);
    }
    const isDiscounted = prod.discountPrice != null && prod.discountPrice < prod.price;
    const effectivePrice = isDiscounted ? (prod.discountPrice as number) : prod.price;
    subtotalAmount += effectivePrice;

    orderItems.push({
      productId: prod._id as mongoose.Types.ObjectId,
      title: prod.title,
      originalPrice: prod.price,
      price: effectivePrice,
      isDiscounted,
      isBundle: prod.productType === "bundle",
    });

    couponSnapshots.push({
      _id: String(prod._id),
      price: prod.price,
      discountPrice: prod.discountPrice,
      productType: prod.productType,
      category: prod.category,
    });
  }

  let discountAmount = 0;
  let appliedCouponCode: string | null = null;

  if (input.couponCode) {
    const coupon = await CouponModel.findOne({ code: input.couponCode }).lean<ICoupon>();
    if (!coupon || !coupon.isActive) {
      throw new AppError(400, ERROR_CODES.COUPON_INVALID, "Invalid or inactive coupon code");
    }
    const now = new Date();
    if (now < new Date(coupon.startDate) || now > new Date(coupon.expiresAt)) {
      throw new AppError(400, ERROR_CODES.COUPON_EXPIRED, "Coupon is expired or not yet active");
    }
    const userRedemptions = await OrderModel.countDocuments({
      couponCode: coupon.code,
      orderStatus: { $ne: "cancelled" },
      paymentStatus: { $ne: "failed" },
      $or: [{ customerEmail: input.customerEmail }, { customerPhone: input.customerPhone }],
    });
    if (userRedemptions >= coupon.usageLimitPerUser) {
      throw new ConflictError(
        ERROR_CODES.COUPON_LIMIT_REACHED,
        "You have already reached the usage limit for this coupon"
      );
    }

    const discountResult = calculateCouponDiscount(coupon, couponSnapshots);
    discountAmount = discountResult.discountAmount;
    appliedCouponCode = coupon.code;
  }

  const totalAmount = Math.max(0, subtotalAmount - discountAmount);
  const effectiveMode = totalAmount === 0 ? "free" : input.paymentMode;
  const effectiveMethod = totalAmount === 0 ? "free" : input.paymentMethod;
  const orderNumber = generateOrderNumber();
  const orderAccessToken = generateRandomToken(24);
  const orderAccessTokenHash = hashToken(orderAccessToken);
  const purchaseEventId = crypto.randomUUID();
  const expiryMs = effectiveMode === "manual" ? MANUAL_EXPIRY_MS : AUTOMATED_EXPIRY_MS;
  const expiresAt = new Date(Date.now() + expiryMs);

  let createdOrder: IOrder | null = null;
  let generatedTokens: GeneratedTokenLink[] = [];

  const settings = await IntegrationSettingModel.findOne({})
    .select("defaultDownloadExpiryHours defaultMaxDownloads")
    .lean();

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      if (appliedCouponCode) {
        await reserveCouponInTx(appliedCouponCode, session);
      }

      const [doc] = await OrderModel.create(
        [
          {
            orderNumber,
            orderAccessTokenHash,
            customerId: context.customerId ?? null,
            customerName: input.customerName,
            customerEmail: input.customerEmail,
            customerPhone: input.customerPhone,
            locale: input.locale,
            items: orderItems,
            subtotalAmount,
            couponCode: appliedCouponCode,
            discountAmount,
            totalAmount,
            paymentMode: effectiveMode,
            paymentMethod: effectiveMethod,
            senderNumber: effectiveMode === "manual" ? input.senderNumber ?? null : null,
            ...(effectiveMode === "manual" && input.transactionId
              ? { transactionId: normalizeTrxId(input.transactionId) }
              : {}),
            paymentStatus:
              effectiveMode === "free"
                ? "paid"
                : effectiveMode === "manual"
                  ? "pending_verification"
                  : "pending",
            orderStatus: effectiveMode === "free" ? "completed" : "pending",
            expiresAt,
            trackingMeta: {
              sessionId: context.sessionId,
              fbp: context.fbp,
              fbc: context.fbc,
              clientIp: context.clientIp,
              userAgent: context.userAgent,
              purchaseEventId,
              capiSent: false,
            },
          },
        ],
        { session }
      );

      createdOrder = doc ?? null;

      if (effectiveMode === "free" && createdOrder) {
        generatedTokens = await issueDownloadTokensForOrder({
          orderId: createdOrder._id as mongoose.Types.ObjectId,
          items: orderItems,
          expiryHours: settings?.defaultDownloadExpiryHours,
          maxDownloads: settings?.defaultMaxDownloads,
          session,
        });
      }
    });
  } finally {
    await session.endSession();
  }

  if (!createdOrder) {
    throw new Error("Order creation failed unexpectedly");
  }

  const orderDoc = createdOrder as IOrder;

  if (effectiveMode === "free") {
    await enqueueOrderFulfillmentSideEffects(orderDoc, generatedTokens);
    return {
      orderNumber: orderDoc.orderNumber,
      orderAccessToken,
      paymentStatus: orderDoc.paymentStatus,
      orderStatus: orderDoc.orderStatus,
      totalAmount: orderDoc.totalAmount,
      downloadLinks: generatedTokens.map((t) => ({
        productId: t.productId,
        downloadUrl: `/api/v1/downloads/${t.rawToken}`,
        expiresAt: t.expiresAt,
        maxDownloads: t.maxDownloads,
      })),
    };
  }

  await enqueueOrderExpiry(String(orderDoc._id), expiryMs);

  await markAbandonedCheckoutsRecovered(
    orderDoc.customerEmail,
    orderDoc._id as mongoose.Types.ObjectId
  );

  if (effectiveMode === "automated") {
    const config = await getUddoktaPayConfig();
    const gatewayUrl = await createUddoktaPaySession(
      {
        orderNumber: orderDoc.orderNumber,
        orderAccessToken,
        amount: orderDoc.totalAmount,
        customerName: orderDoc.customerName,
        customerEmail: orderDoc.customerEmail,
        locale: orderDoc.locale,
      },
      config
    );

    return {
      orderNumber: orderDoc.orderNumber,
      orderAccessToken,
      paymentStatus: orderDoc.paymentStatus,
      gatewayUrl,
      expiresAt: orderDoc.expiresAt,
    };
  }

  return {
    orderNumber: orderDoc.orderNumber,
    orderAccessToken,
    paymentStatus: orderDoc.paymentStatus,
    expiresAt: orderDoc.expiresAt,
  };
}

async function enqueueOrderFulfillmentSideEffects(
  order: IOrder,
  tokens: GeneratedTokenLink[]
): Promise<void> {
  const purchaseEventId = order.trackingMeta?.purchaseEventId || crypto.randomUUID();

  const trackDoc = await TrackingEventModel.create({
    eventName: "Purchase",
    eventId: purchaseEventId,
    sessionId: order.trackingMeta?.sessionId || `order_${order.orderNumber}`,
    customerId: order.customerId ?? null,
    orderId: order._id,
    fbp: order.trackingMeta?.fbp ?? null,
    fbc: order.trackingMeta?.fbc ?? null,
    clientIp: order.trackingMeta?.clientIp ?? null,
    userAgent: order.trackingMeta?.userAgent ?? null,
    capiStatus: "pending",
  });

  await enqueueCapiJob({
    trackingEventId: String(trackDoc._id),
    eventName: "Purchase",
    eventId: purchaseEventId,
    orderId: String(order._id),
    value: order.totalAmount,
    currency: "BDT",
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    customerName: order.customerName,
    fbp: order.trackingMeta?.fbp,
    fbc: order.trackingMeta?.fbc,
    clientIp: order.trackingMeta?.clientIp,
    userAgent: order.trackingMeta?.userAgent,
  });

  await enqueueEmailJob({
    triggerKey: "order_confirmation",
    recipientEmail: order.customerEmail,
    locale: order.locale,
    orderId: String(order._id),
    mergeVariables: {
      customerName: order.customerName,
      orderNumber: order.orderNumber,
      totalAmount: order.totalAmount,
      downloadLinks: tokens.map((t) => ({
        productId: t.productId,
        url: `${process.env.NEXT_PUBLIC_APP_URL || ""}/api/v1/downloads/${t.rawToken}`,
        expiresAt: t.expiresAt.toISOString(),
      })),
    },
  });

  const downloadUrls = tokens.map(
    (t) => `${process.env.NEXT_PUBLIC_APP_URL || ""}/api/v1/downloads/${t.rawToken}`
  );

  // Schedule post-purchase cross-sell email 24h after paid fulfillment
  await enqueueLifecycleJob(
    "post-purchase-cross-sell",
    { orderId: String(order._id) },
    24 * 60 * 60 * 1000
  );

  // Dispatch WhatsApp / BD SMS download links alongside email (non-blocking)
  await dispatchOrderMessagingSideEffects({
    toPhone: order.customerPhone,
    customerName: order.customerName,
    orderNumber: order.orderNumber,
    locale: order.locale,
    downloadUrls,
  });
}

export async function fulfillOrder(params: {
  orderId: string;
  gatewayTrxRef?: string;
  verifiedBy?: string;
}) {
  const settings = await IntegrationSettingModel.findOne({})
    .select("defaultDownloadExpiryHours defaultMaxDownloads")
    .lean();

  let fulfilledOrder: IOrder | null = null;
  let generatedTokens: GeneratedTokenLink[] = [];

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const updated = await OrderModel.findOneAndUpdate(
        {
          _id: params.orderId,
          paymentStatus: { $in: ["pending", "pending_verification"] },
        },
        {
          $set: {
            paymentStatus: "paid",
            orderStatus: "completed",
            ...(params.gatewayTrxRef ? { gatewayTrxRef: params.gatewayTrxRef } : {}),
            ...(params.verifiedBy
              ? { verifiedBy: params.verifiedBy, verifiedAt: new Date() }
              : {}),
          },
        },
        { new: true, session }
      );

      if (!updated) {
        throw new ConflictError(
          ERROR_CODES.ORDER_ALREADY_PROCESSED,
          "Order is already processed or cancelled"
        );
      }

      fulfilledOrder = updated;
      generatedTokens = await issueDownloadTokensForOrder({
        orderId: updated._id as mongoose.Types.ObjectId,
        items: updated.items,
        expiryHours: settings?.defaultDownloadExpiryHours,
        maxDownloads: settings?.defaultMaxDownloads,
        session,
      });
    });
  } finally {
    await session.endSession();
  }

  if (fulfilledOrder) {
    await enqueueOrderFulfillmentSideEffects(fulfilledOrder, generatedTokens);
  }

  return { order: fulfilledOrder!, tokens: generatedTokens };
}

export async function getOrderByNumber(params: {
  orderNumber: string;
  accessToken?: string;
  customerId?: string;
}) {
  const order = await OrderModel.findOne({ orderNumber: params.orderNumber }).lean<IOrder>();
  if (!order) {
    throw new NotFoundError("Order not found");
  }

  const hasValidToken =
    !!params.accessToken && hashToken(params.accessToken) === order.orderAccessTokenHash;
  const isOwner =
    !!params.customerId && !!order.customerId && String(order.customerId) === params.customerId;

  if (!hasValidToken && !isOwner) {
    throw new ForbiddenError(
      ERROR_CODES.INVALID_ORDER_ACCESS_TOKEN,
      "Invalid or missing order access token"
    );
  }

  const tokens =
    order.paymentStatus === "paid"
      ? await DownloadTokenModel.find({ orderId: order._id, isRevoked: false })
          .select("productId expiresAt maxDownloads downloadCount regenerationStatus")
          .lean()
      : [];

  const { orderAccessTokenHash: _stripped, ...safeOrder } = order;
  return { ...safeOrder, downloadTokens: tokens };
}

export async function lookupGuestOrder(input: OrderLookupInput) {
  const normalizedContact = BD_PHONE_REGEX.test(input.contact)
    ? normalizeBdPhone(input.contact)
    : input.contact.toLowerCase();

  const order = await OrderModel.findOne({
    orderNumber: input.orderNumber,
    $or: [{ customerEmail: normalizedContact }, { customerPhone: normalizedContact }],
  });

  if (!order) {
    throw new NotFoundError("Order not found for the provided contact details");
  }

  const orderAccessToken = generateRandomToken(24);
  order.orderAccessTokenHash = hashToken(orderAccessToken);
  await order.save();

  return {
    orderNumber: order.orderNumber,
    orderAccessToken,
    paymentStatus: order.paymentStatus,
    orderStatus: order.orderStatus,
  };
}

export async function retryAutomatedPayment(params: {
  orderNumber: string;
  accessToken?: string;
}) {
  const order = await OrderModel.findOne({ orderNumber: params.orderNumber }).lean<IOrder>();
  if (!order) {
    throw new NotFoundError("Order not found");
  }

  if (!params.accessToken || hashToken(params.accessToken) !== order.orderAccessTokenHash) {
    throw new ForbiddenError(
      ERROR_CODES.INVALID_ORDER_ACCESS_TOKEN,
      "Invalid or missing order access token"
    );
  }

  if (order.paymentMode !== "automated" || order.paymentStatus !== "pending") {
    throw new ConflictError(
      ERROR_CODES.ORDER_ALREADY_PROCESSED,
      "Only unpaid pending automated orders can retry payment"
    );
  }

  if (new Date(order.expiresAt).getTime() <= Date.now()) {
    throw new AppError(400, ERROR_CODES.ORDER_ALREADY_PROCESSED, "Order has expired");
  }

  const config = await getUddoktaPayConfig();
  const gatewayUrl = await createUddoktaPaySession(
    {
      orderNumber: order.orderNumber,
      orderAccessToken: params.accessToken,
      amount: order.totalAmount,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      locale: order.locale,
    },
    config
  );

  return { gatewayUrl, expiresAt: order.expiresAt };
}

export async function handleUddoktaPayWebhook(params: {
  rawBody: Buffer;
  apiKeyHeader: string | undefined;
}): Promise<{ processed: boolean; duplicate?: boolean }> {
  const config = await getUddoktaPayConfig();
  if (!verifyUddoktaPaySignature(params.apiKeyHeader, config.apiKey)) {
    throw new UnauthorizedError(ERROR_CODES.AUTH_REQUIRED, "Invalid UddoktaPay webhook signature");
  }

  const payload = JSON.parse(params.rawBody.toString("utf8")) as {
    invoice_id?: string;
    metadata?: { orderNumber?: string };
  };

  if (!payload.invoice_id) {
    throw new ValidationError("Missing invoice_id in webhook payload");
  }

  const verification = await verifyUddoktaPayPayment(payload.invoice_id, config);
  if (verification.status.toUpperCase() !== "COMPLETED") {
    return { processed: false };
  }

  const orderNumber = verification.metadata?.orderNumber || payload.metadata?.orderNumber;
  if (!orderNumber) {
    throw new ValidationError("Missing orderNumber in verified payment metadata");
  }

  const order = await OrderModel.findOne({ orderNumber }).select("_id totalAmount").lean();
  if (!order) {
    throw new NotFoundError("Order not found");
  }

  if (verification.amount < order.totalAmount) {
    throw new ValidationError("Verified payment amount is less than order total");
  }

  try {
    await fulfillOrder({
      orderId: String(order._id),
      gatewayTrxRef: payload.invoice_id,
    });
    return { processed: true };
  } catch (err) {
    if (err instanceof ConflictError && err.code === ERROR_CODES.ORDER_ALREADY_PROCESSED) {
      return { processed: true, duplicate: true };
    }
    throw err;
  }
}
