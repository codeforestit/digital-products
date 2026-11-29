import type { Request, Response, NextFunction } from "express";
import { getRedisClient } from "../config/redis";
import { logger } from "../config/logger";
import { RateLimitError } from "../utils/errors";

interface RateLimitOptions {
  windowMs: number;
  max: number;
  keyPrefix: string;
}

export function createRateLimiter({ windowMs, max, keyPrefix }: RateLimitOptions) {
  const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const redis = getRedisClient();
      if (redis.status !== "ready") {
        // Fail open during Redis outage so legitimate checkout/tracking is not blocked
        return next();
      }

      const identifier = req.ip || req.socket.remoteAddress || "unknown";
      const key = `rl:${keyPrefix}:${identifier}`;

      const count = await redis.incr(key);
      if (count === 1) {
        await redis.expire(key, windowSeconds);
      }

      const ttl = await redis.ttl(key);
      const retryAfter = ttl > 0 ? ttl : windowSeconds;

      res.setHeader("X-RateLimit-Limit", String(max));
      res.setHeader("X-RateLimit-Remaining", String(Math.max(0, max - count)));

      if (count > max) {
        res.setHeader("Retry-After", String(retryAfter));
        return next(new RateLimitError(retryAfter));
      }

      return next();
    } catch (err) {
      logger.warn("Rate limiter failed open due to Redis error", {
        error: err instanceof Error ? err.message : String(err),
      });
      return next();
    }
  };
}
