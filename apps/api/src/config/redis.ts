import Redis from "ioredis";
import { env } from "./env";
import { logger } from "./logger";

let redisClient: Redis | null = null;

export function getRedisClient(): Redis {
  if (!redisClient) {
    redisClient = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: null, // Required for BullMQ
      lazyConnect: true,
      enableReadyCheck: true,
      retryStrategy(times) {
        return Math.min(times * 500, 10_000);
      },
    });

    redisClient.on("connect", () => {
      logger.info("Redis connected");
    });

    redisClient.on("error", (err) => {
      // Never crash the API process on transient Redis outages
      logger.warn("Redis connection error", { error: err.message });
    });
  }

  return redisClient;
}

export async function connectRedis(): Promise<void> {
  const client = getRedisClient();
  if (client.status === "wait") {
    await client.connect();
  }
}

export async function getRedisStatus(): Promise<"up" | "down"> {
  if (!redisClient || redisClient.status !== "ready") {
    return "down";
  }

  try {
    const pong = await Promise.race([
      redisClient.ping(),
      new Promise<string>((_, reject) => setTimeout(() => reject(new Error("timeout")), 1000)),
    ]);
    return pong === "PONG" ? "up" : "down";
  } catch {
    return "down";
  }
}

export async function disconnectRedis(): Promise<void> {
  if (redisClient) {
    await redisClient.quit().catch(() => {
      redisClient?.disconnect();
    });
    redisClient = null;
    logger.info("Redis disconnected gracefully");
  }
}
