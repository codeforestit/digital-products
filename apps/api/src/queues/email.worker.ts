import { Worker, type Job } from "bullmq";
import { getRedisClient } from "../config/redis";
import { logger } from "../config/logger";
import { processEmailJob, type EmailJobPayload } from "../modules/emails/email.service";

export function createEmailWorker(): Worker<EmailJobPayload> {
  const worker = new Worker<EmailJobPayload>(
    "email-dispatch",
    async (job: Job<EmailJobPayload>) => {
      await processEmailJob(job.data, job.attemptsMade);
    },
    {
      connection: getRedisClient() as never,
      concurrency: 5,
    }
  );

  worker.on("failed", (job, err) => {
    const maxAttempts = job?.opts?.attempts ?? 5;
    if (job && job.attemptsMade >= maxAttempts) {
      logger.error("DLQ ALERT: Email job permanently failed after max retries", {
        jobId: job.id,
        triggerKey: job.data.triggerKey,
        recipientEmail: job.data.recipientEmail,
        error: err.message,
      });
    } else {
      logger.warn("Email job attempt failed, will retry", {
        jobId: job?.id,
        attempt: job?.attemptsMade,
        error: err.message,
      });
    }
  });

  return worker;
}
