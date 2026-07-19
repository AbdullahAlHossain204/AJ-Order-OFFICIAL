import { createApp } from "./app";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { prisma } from "./lib/prisma";
import { connectRedis, redis } from "./config/redis";
import "./queues/task.worker";
async function bootstrap(): Promise<void> {
  await prisma.$connect();
  logger.info("Database connected");

  await connectRedis();

  const app = createApp();

  const server = app.listen(env.PORT, () => {
    logger.info(`🚀 AJ Order AI API running on port ${env.PORT} [${env.NODE_ENV}]`);
  });

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await prisma.$disconnect();
      try {
        await redis.quit();
      } catch {
        // Redis may not be connected; ignore.
      }
      logger.info("Shutdown complete");
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

bootstrap().catch((err) => {
  logger.error({ err }, "Failed to start server");
  process.exit(1);
});
