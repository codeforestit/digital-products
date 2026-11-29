import { Worker, UnrecoverableError, type Job } from "bullmq";
import { getRedisClient } from "../config/redis";
import { logger } from "../config/logger";
import { dispatchCapiEvent, type CapiJobPayload } from "../modules/tracking/capi.service";

export function createCapiWorker(): Worker<CapiJobPayload> {
  const worker = new Worker<CapiJobPayload>(
    "capi-dispatch",
    async (job: Job<CapiJobPayload>) => {
      await dispatchCapiEvent(job.data);
    },
    {
      connection: getRedisClient() as never,
      concurrency: 10,
    }
  );

  worker.on("failed", (job, err) => {
    const maxAttempts = job?.opts?.attempts ?? 5;
    if (err instanceof UnrecoverableError || (job && job.attemptsMade >= maxAttempts)) {
      logger.error("DLQ ALERT: Meta CAPI job permanently failed", {
        jobId: job?.id,
        eventName: job?.data?.eventName,
        eventId: job?.data?.eventId,
        error: err.message,
      });
    } else {
      logger.warn("Meta CAPI job attempt failed, will retry", {
        jobId: job?.id,
        attempt: job?.attemptsMade,
        error: err.message,
      });
    }
  });

  return worker;
}
