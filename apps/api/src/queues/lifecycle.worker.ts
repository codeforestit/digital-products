import { Worker, type Job } from "bullmq";
import { getRedisClient } from "../config/redis";
import { logger } from "../config/logger";
import {
  processAbandonedCheckoutJob,
  processPostPurchaseCrossSellJob,
} from "../modules/emails/lifecycle.service";

export function createLifecycleWorker(): Worker {
  const worker = new Worker(
    "lifecycle-email",
    async (job: Job) => {
      if (job.name === "abandoned-checkout-check") {
        await processAbandonedCheckoutJob(job.data as { abandonedCheckoutId: string });
      } else if (job.name === "post-purchase-cross-sell") {
        await processPostPurchaseCrossSellJob(job.data as { orderId: string });
      }
    },
    {
      connection: getRedisClient() as never,
      concurrency: 5,
    }
  );

  worker.on("failed", (job, err) => {
    logger.warn("Lifecycle email job failed", {
      jobId: job?.id,
      name: job?.name,
      error: err.message,
    });
  });

  return worker;
}
