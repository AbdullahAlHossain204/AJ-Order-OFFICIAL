import express, { Application } from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import { env } from "./config/env";
import { logger } from "./config/logger";
import routes from "./routes";
import { notFoundHandler } from "./middlewares/notFound.middleware";
import { errorHandler } from "./middlewares/errorHandler.middleware";
import authRouter from "./auth"; // Auth routes (register & login)

export function createApp(): Application {
  const app = express();

  // Security & parsing middleware
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
    })
  );
  app.use(
    express.json({
      limit: "1mb",
      // 💬 Meta webhook signature (X-Hub-Signature-256) আসল raw bytes-এর উপর হ্যাশ করা হয়,
      // তাই parse করার আগেই raw body-টা req.rawBody-তে ধরে রাখা হচ্ছে
      verify: (req: any, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  // Request logging
  app.use(pinoHttp({ logger }));

  // 🔑 Auth routes
  app.use("/api/v1/auth", authRouter);

  // API routes
  app.use(env.API_PREFIX, routes);

  // 404 + centralized error handling (must be last)
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}