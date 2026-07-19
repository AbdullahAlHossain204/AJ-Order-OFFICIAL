import pino from "pino";
import { env } from "./env";

/**
 * Centralized application logger.
 * Pretty-prints in development, structured JSON in production
 * (so logs are easy to ship to a log aggregator later).
 */
export const logger = pino({
  level: env.LOG_LEVEL,
  transport:
    env.NODE_ENV === "development"
      ? {
          target: "pino-pretty",
          options: {
            colorize: true,
            translateTime: "yyyy-mm-dd HH:MM:ss",
            ignore: "pid,hostname",
          },
        }
      : undefined,
  base: {
    env: env.NODE_ENV,
  },
});
