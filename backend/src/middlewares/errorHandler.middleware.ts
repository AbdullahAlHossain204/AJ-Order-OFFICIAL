import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { PrismaClientKnownRequestError } from "@prisma/client/runtime/library";
import { AppError } from "../utils/AppError";
import { env } from "../config/env";
import { logger } from "../config/logger";

/**
 * Single place where every error in the app ends up.
 * Normalizes AppError, ZodError, Prisma errors, and unknown errors
 * into the same JSON response shape.
 */
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction
): void {
  // 1. Known, deliberate application errors
  if (err instanceof AppError) {
    logger.warn({ err, path: req.path }, err.message);
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }

  // 2. Zod validation errors (in case one slips past the validator middleware)
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      details: err.flatten().fieldErrors,
    });
    return;
  }

  // 3. Prisma known request errors (e.g. unique constraint violation)
  if (err instanceof PrismaClientKnownRequestError) {
    logger.warn({ err }, "Prisma known request error");

    if (err.code === "P2002") {
      res.status(409).json({
        success: false,
        message: "A record with this value already exists",
        details: err.meta,
      });
      return;
    }

    res.status(400).json({
      success: false,
      message: "Database request error",
    });
    return;
  }

  // 4. Anything unexpected -> log full details, hide internals from client
  logger.error({ err, path: req.path }, "Unhandled error");

  res.status(500).json({
    success: false,
    message: "Internal server error",
    ...(env.NODE_ENV === "development" && err instanceof Error
      ? { stack: err.stack }
      : {}),
  });
}
