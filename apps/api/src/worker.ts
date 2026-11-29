import { env } from "./config/env";
import { logger } from "./config/logger";
import { connectDB, disconnectDB } from "./config/db";
import { connectRedis, disconnectRedis } from "./config/redis";
import { createEmailWorker } from "./queues/email.worker";
import { createCapiWorker } from "./queues/capi.worker";
import {
  createOrderExpiryWorker,
  startReconciliationInterval,
} from "./queues/reconcile.worker";

async function startWorker(): Promise<void> {
  await connectDB();
  await connectRedis();

  const emailWorker = createEmailWorker();
  const capiWorker = createCapiWorker();
  const orderExpiryWorker = createOrderExpiryWorker();
  const reconcileTimer = startReconciliationInterval();

  logger.info("BullMQ worker process initialized (email, capi, order-expiry, reconcile)", {
    env: env.NODE_ENV,
  });

  let isShuttingDown = false;
  const shutdown = async (signal: string) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    logger.info(`Worker received ${signal}, shutting down gracefully...`);

    clearInterval(reconcileTimer);
    await Promise.allSettled([
      emailWorker.close(),
      capiWorker.close(),
      orderExpiryWorker.close(),
      disconnectDB(),
      disconnectRedis(),
    ]);
    logger.info("Worker shutdown complete");
    process.exit(0);
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

if (env.NODE_ENV !== "test") {
  startWorker().catch((err) => {
    logger.error("Failed to start BullMQ worker process", {
      error: err instanceof Error ? err.message : String(err),
    });
    process.exit(1);
  });
}
