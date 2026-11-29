import type http from "node:http";
import { app } from "./app";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { connectDB, disconnectDB } from "./config/db";
import { connectRedis, disconnectRedis } from "./config/redis";

export { app };

async function startServer(): Promise<void> {
  await connectDB();

  try {
    await connectRedis();
  } catch (err) {
    // Allow API startup even if Redis is temporarily unavailable
    logger.warn("Starting API without active Redis connection", {
      error: err instanceof Error ? err.message : String(err),
    });
  }

  const server: http.Server = app.listen(env.PORT, () => {
    logger.info(`API server listening on port ${env.PORT}`, { env: env.NODE_ENV });
  });

  let isShuttingDown = false;
  const shutdown = async (signal: string) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    logger.info(`Received ${signal}, starting graceful shutdown...`);

    server.close(async () => {
      await Promise.allSettled([disconnectDB(), disconnectRedis()]);
      logger.info("Graceful shutdown complete");
      process.exit(0);
    });

    setTimeout(() => {
      logger.error("Forced shutdown after timeout");
      process.exit(1);
    }, 10_000).unref();
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

if (env.NODE_ENV !== "test") {
  startServer().catch((err) => {
    logger.error("Failed to start API server", {
      error: err instanceof Error ? err.message : String(err),
    });
    process.exit(1);
  });
}
