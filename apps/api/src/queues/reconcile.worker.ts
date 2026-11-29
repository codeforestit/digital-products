import mongoose from "mongoose";
import { Worker, type Job } from "bullmq";
import { getRedisClient } from "../config/redis";
import { logger } from "../config/logger";
import { OrderModel, type IOrder } from "../modules/orders/order.model";
import { releaseCouponInTx } from "../modules/coupons/coupon.service";
import { TrackingEventModel } from "../modules/tracking/trackingEvent.model";
import { EmailLogModel } from "../modules/emails/emailLog.model";
import { enqueueCapiJob, enqueueEmailJob } from "./queue.producer";

export async function expireUnpaidOrder(orderId: string): Promise<boolean> {
  let expiredOrder: IOrder | null = null;

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const updated = await OrderModel.findOneAndUpdate(
        {
          _id: orderId,
          paymentStatus: { $in: ["pending", "pending_verification"] },
        },
        {
          $set: {
            paymentStatus: "failed",
            orderStatus: "cancelled",
            rejectionReason: "Payment window expired",
          },
        },
        { new: true, session }
      );

      if (!updated) return;

      if (updated.couponCode) {
        await releaseCouponInTx(updated.couponCode, session);
      }

      expiredOrder = updated;
    });
  } finally {
    await session.endSession();
  }

  if (!expiredOrder) return false;

  const doc = expiredOrder as IOrder;
  await enqueueEmailJob({
    triggerKey: "order_expired",
    recipientEmail: doc.customerEmail,
    locale: doc.locale,
    orderId: String(doc._id),
    mergeVariables: {
      customerName: doc.customerName,
      orderNumber: doc.orderNumber,
    },
  });

  return true;
}

export function createOrderExpiryWorker(): Worker<{ orderId: string }> {
  return new Worker<{ orderId: string }>(
    "order-expiry",
    async (job: Job<{ orderId: string }>) => {
      await expireUnpaidOrder(job.data.orderId);
    },
    {
      connection: getRedisClient() as never,
      concurrency: 5,
    }
  );
}

/**
 * 5-minute periodic sweep:
 * (a) Expires missed unpaid orders (e.g. if Redis was down at checkout)
 * (b) Re-enqueues pending trackingEvents & queued emailLogs once Redis recovers
 */
export async function runReconciliationSweep(): Promise<{
  expiredOrders: number;
  requeuedCapi: number;
  requeuedEmails: number;
}> {
  const now = new Date();
  const staleCutoff = new Date(now.getTime() - 60_000);

  // (a) Missed order expirations
  const expiredCandidates = await OrderModel.find({
    paymentStatus: { $in: ["pending", "pending_verification"] },
    expiresAt: { $lte: now },
  })
    .select("_id")
    .limit(50)
    .lean();

  let expiredOrders = 0;
  for (const ord of expiredCandidates) {
    const didExpire = await expireUnpaidOrder(String(ord._id));
    if (didExpire) expiredOrders++;
  }

  let requeuedCapi = 0;
  let requeuedEmails = 0;

  // (b) Reconcile pending CAPI & queued emails only if Redis is ready
  const redis = getRedisClient();
  if (redis.status === "ready") {
    const pendingEvents = await TrackingEventModel.find({
      capiStatus: "pending",
      createdAt: { $lte: staleCutoff },
    })
      .limit(100)
      .lean();

    for (const evt of pendingEvents) {
      await enqueueCapiJob({
        trackingEventId: String(evt._id),
        eventName: evt.eventName,
        eventId: evt.eventId,
        orderId: evt.orderId ? String(evt.orderId) : null,
        fbp: evt.fbp,
        fbc: evt.fbc,
        clientIp: evt.clientIp,
        userAgent: evt.userAgent,
      });
      requeuedCapi++;
    }

    const queuedEmails = await EmailLogModel.find({
      status: "queued",
      createdAt: { $lte: staleCutoff },
    })
      .limit(50)
      .lean();

    for (const mail of queuedEmails) {
      await enqueueEmailJob({
        triggerKey: mail.triggerKey,
        recipientEmail: mail.recipientEmail,
        orderId: mail.orderId ? String(mail.orderId) : null,
      });
      requeuedEmails++;
    }
  }

  if (expiredOrders > 0 || requeuedCapi > 0 || requeuedEmails > 0) {
    logger.info("Reconciliation sweep completed", {
      expiredOrders,
      requeuedCapi,
      requeuedEmails,
    });
  }

  return { expiredOrders, requeuedCapi, requeuedEmails };
}

export function startReconciliationInterval(intervalMs = 5 * 60 * 1000): NodeJS.Timeout {
  const timer = setInterval(() => {
    void runReconciliationSweep().catch((err) => {
      logger.error("Reconciliation sweep error", {
        error: err instanceof Error ? err.message : String(err),
      });
    });
  }, intervalMs);
  timer.unref();
  return timer;
}
