import mongoose from "mongoose";
import { ERROR_CODES, type AdminRole } from "@digital-product/shared";
import { OrderModel, type IOrder } from "./order.model";
import { DownloadTokenModel } from "../downloads/downloadToken.model";
import { releaseCouponInTx } from "../coupons/coupon.service";
import { fulfillOrder } from "./order.service";
import { enqueueEmailJob } from "../../queues/queue.producer";
import { recordAuditLog } from "../settings/audit.service";
import { ConflictError } from "../../utils/errors";

export interface OrderActor {
  actorId: string;
  actorRole: AdminRole;
  ip?: string | null;
}

export async function listAdminOrders(query: {
  paymentStatus?: string;
  orderStatus?: string;
  paymentMode?: string;
  q?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(50, Math.max(1, query.limit ?? 20));
  const filter: Record<string, unknown> = {};

  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
  if (query.orderStatus) filter.orderStatus = query.orderStatus;
  if (query.paymentMode) filter.paymentMode = query.paymentMode;
  if (query.q) {
    filter.$or = [
      { orderNumber: { $regex: query.q, $options: "i" } },
      { customerEmail: { $regex: query.q, $options: "i" } },
      { customerPhone: { $regex: query.q, $options: "i" } },
      { transactionId: { $regex: query.q, $options: "i" } },
    ];
  }

  const [items, total] = await Promise.all([
    OrderModel.find(filter)
      .select("-orderAccessTokenHash")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    OrderModel.countDocuments(filter),
  ]);

  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function approveManualOrder(params: { orderId: string; actor: OrderActor }) {
  const result = await fulfillOrder({
    orderId: params.orderId,
    verifiedBy: params.actor.actorId,
  });

  await recordAuditLog({
    actorId: params.actor.actorId,
    actorRole: params.actor.actorRole,
    action: "ORDER_APPROVED",
    targetType: "order",
    targetId: params.orderId,
    metadata: { orderNumber: result.order.orderNumber, tokenCount: result.tokens.length },
    ip: params.actor.ip ?? null,
  });

  return result.order;
}

export async function rejectManualOrder(params: {
  orderId: string;
  rejectionReason: string;
  actor: OrderActor;
}) {
  let rejectedOrder: IOrder | null = null;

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
            paymentStatus: "failed",
            orderStatus: "cancelled",
            rejectionReason: params.rejectionReason,
            verifiedBy: params.actor.actorId,
            verifiedAt: new Date(),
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

      if (updated.couponCode) {
        await releaseCouponInTx(updated.couponCode, session);
      }

      rejectedOrder = updated;
    });
  } finally {
    await session.endSession();
  }

  const orderDoc = rejectedOrder!;

  await enqueueEmailJob({
    triggerKey: "order_rejected",
    recipientEmail: orderDoc.customerEmail,
    locale: orderDoc.locale,
    orderId: String(orderDoc._id),
    mergeVariables: {
      customerName: orderDoc.customerName,
      orderNumber: orderDoc.orderNumber,
      rejectionReason: params.rejectionReason,
      couponCode: orderDoc.couponCode,
    },
  });

  await recordAuditLog({
    actorId: params.actor.actorId,
    actorRole: params.actor.actorRole,
    action: "ORDER_REJECTED",
    targetType: "order",
    targetId: params.orderId,
    metadata: {
      orderNumber: orderDoc.orderNumber,
      rejectionReason: params.rejectionReason,
      releasedCoupon: orderDoc.couponCode,
    },
    ip: params.actor.ip ?? null,
  });

  return orderDoc;
}

export async function refundOrder(params: {
  orderId: string;
  reason: string;
  actor: OrderActor;
}) {
  let refundedOrder: IOrder | null = null;

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const updated = await OrderModel.findOneAndUpdate(
        { _id: params.orderId, paymentStatus: "paid" },
        {
          $set: {
            paymentStatus: "refunded",
            orderStatus: "cancelled",
            rejectionReason: params.reason,
          },
        },
        { new: true, session }
      );

      if (!updated) {
        throw new ConflictError(
          ERROR_CODES.ORDER_ALREADY_PROCESSED,
          "Only paid orders can be refunded"
        );
      }

      await DownloadTokenModel.updateMany(
        { orderId: updated._id },
        { $set: { isRevoked: true } },
        { session }
      );

      refundedOrder = updated;
    });
  } finally {
    await session.endSession();
  }

  const orderDoc = refundedOrder!;

  await recordAuditLog({
    actorId: params.actor.actorId,
    actorRole: params.actor.actorRole,
    action: "ORDER_REFUNDED",
    targetType: "order",
    targetId: params.orderId,
    metadata: { orderNumber: orderDoc.orderNumber, reason: params.reason },
    ip: params.actor.ip ?? null,
  });

  return orderDoc;
}
