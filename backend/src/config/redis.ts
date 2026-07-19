import Redis from "ioredis";
import { env } from "./env";
import { logger } from "./logger";

/**
 * Redis client is initialized eagerly but is NOT wired into any
 * business logic yet. It exists so future features (session cache,
 * rate limiting, job queues, AI response caching) can rely on a
 * single shared connection without re-plumbing configuration.
 */
export const redis = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: 3,
});

redis.on("connect", () => {
  logger.info("Redis connected");
});

redis.on("error", (err) => {
  logger.error({ err }, "Redis connection error");
});

export async function connectRedis(): Promise<void> {
  try {
    // লোকাল টেস্ট করার জন্য সাময়িকভাবে রেডিস কানেকশন বন্ধ রাখা হলো
    // await redis.connect();
    
    logger.info("Redis connection bypassed for development.");
  } catch (err) {
    logger.error({ err }, "Failed to connect to Redis. Continuing without it for now.");
  }
}