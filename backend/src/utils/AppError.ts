/**
 * Base class for all predictable, "operational" errors thrown
 * deliberately by services/controllers (e.g. validation failure,
 * not found, unauthorized). The centralized error handler uses
 * `isOperational` to distinguish these from unexpected bugs.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly details?: unknown;

  constructor(message: string, statusCode = 500, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    this.details = details;

    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message = "Bad request", details?: unknown) {
    return new AppError(message, 400, details);
  }

  static unauthorized(message = "Unauthorized") {
    return new AppError(message, 401);
  }

  static forbidden(message = "Forbidden") {
    return new AppError(message, 403);
  }

  static notFound(message = "Resource not found") {
    return new AppError(message, 404);
  }

  static conflict(message = "Resource already exists", details?: unknown) {
    return new AppError(message, 409, details);
  }

  static internal(message = "Internal server error") {
    return new AppError(message, 500);
  }
}
