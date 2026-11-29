import { Queue } from "bullmq";
import { getRedisClient } from "../config/redis";
import { logger } from "../config/logger";

let orderExpiryQueue: Queue | null = null;
let emailQueue: Queue | null = null;
let capiQueue: Queue | null = null;
let lifecycleQueue: Queue | null = null;

function getQueues() {
  const connection = getRedisClient() as never;
  if (!orderExpiryQueue) {
    orderExpiryQueue = new Queue("order-expiry", { connection });
  }
  if (!emailQueue) {
    emailQueue = new Queue("email-dispatch", {
      connection,
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: "exponential", delay: 60_000 },
        removeOnComplete: 100,
        removeOnFail: false,
      },
    });
  }
  if (!capiQueue) {
    capiQueue = new Queue("capi-dispatch", {
      connection,
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: "exponential", delay: 60_000 },
        removeOnComplete: 100,
        removeOnFail: false,
      },
    });
  }
  if (!lifecycleQueue) {
    lifecycleQueue = new Queue("lifecycle-email", {
      connection,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 60_000 },
        removeOnComplete: 100,
        removeOnFail: false,
      },
    });
  }
  return { orderExpiryQueue, emailQueue, capiQueue, lifecycleQueue };
}

export async function enqueueOrderExpiry(orderId: string, delayMs: number): Promise<void> {
  try {
    const redis = getRedisClient();
    if (redis.status !== "ready") return;
    const { orderExpiryQueue: q } = getQueues();
    await q.add("expire-order", { orderId }, { delay: delayMs, jobId: `expire-${orderId}` });
  } catch (err) {
    logger.warn("Failed to enqueue order expiry job; cron reconciliation will handle", {
      orderId,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function enqueueEmailJob(payload: Record<string, unknown>, delayMs = 0): Promise<void> {
  try {
    const redis = getRedisClient();
    if (redis.status !== "ready") return;
    const { emailQueue: q } = getQueues();
    await q.add("send-email", payload, delayMs > 0 ? { delay: delayMs } : undefined);
  } catch (err) {
    logger.warn("Failed to enqueue email job; persisted in MongoDB for sweep", {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function enqueueCapiJob(payload: Record<string, unknown>): Promise<void> {
  try {
    const redis = getRedisClient();
    if (redis.status !== "ready") return;
    const { capiQueue: q } = getQueues();
    await q.add("send-capi", payload);
  } catch (err) {
    logger.warn("Failed to enqueue CAPI job; persisted in MongoDB for sweep", {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function enqueueLifecycleJob(
  name: "abandoned-checkout-check" | "post-purchase-cross-sell",
  payload: Record<string, unknown>,
  delayMs: number
): Promise<void> {
  try {
    const redis = getRedisClient();
    if (redis.status !== "ready") return;
    const { lifecycleQueue: q } = getQueues();
    await q.add(name, payload, delayMs > 0 ? { delay: delayMs } : undefined);
  } catch (err) {
    logger.warn("Failed to enqueue lifecycle job", {
      name,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
