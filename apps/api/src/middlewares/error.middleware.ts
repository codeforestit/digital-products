import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { ERROR_CODES, type ApiErrorResponse } from "@digital-product/shared";
import { env } from "../config/env";
import { logger } from "../config/logger";
import { AppError, RateLimitError } from "../utils/errors";

interface MongoDuplicateError extends Error {
  code?: number;
  keyPattern?: Record<string, number>;
}

export function errorMiddleware(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = req.requestId;

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join(".") || undefined,
      issue: issue.message,
    }));

    const body: ApiErrorResponse = {
      success: false,
      error: {
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Invalid input parameters",
        details,
        requestId,
      },
    };
    res.status(400).json(body);
    return;
  }

  if (err instanceof AppError) {
    if (err instanceof RateLimitError) {
      res.setHeader("Retry-After", String(err.retryAfterSeconds));
    }

    const body: ApiErrorResponse = {
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
        requestId,
      },
    };
    res.status(err.statusCode).json(body);
    return;
  }

  // Mongoose duplicate key error (E11000)
  const mongoErr = err as MongoDuplicateError;
  if (mongoErr && mongoErr.code === 11000) {
    const keyFields = Object.keys(mongoErr.keyPattern ?? {});
    const isTrxId = keyFields.includes("transactionId");
    const code = isTrxId ? ERROR_CODES.DUPLICATE_TRX_ID : "DUPLICATE_RESOURCE";
    const message = isTrxId
      ? "This Transaction ID (TrxID) has already been submitted"
      : `Duplicate value for ${keyFields.join(", ") || "unique field"}`;

    const body: ApiErrorResponse = {
      success: false,
      error: {
        code,
        message,
        requestId,
      },
    };
    res.status(409).json(body);
    return;
  }

  // Unexpected / internal errors — never leak stack traces in production
  const errorMessage = err instanceof Error ? err.message : "Unknown internal error";
  logger.error("Unhandled server error", {
    requestId,
    path: req.originalUrl,
    method: req.method,
    error: errorMessage,
    ...(env.NODE_ENV !== "production" && err instanceof Error ? { stack: err.stack } : {}),
  });

  const body: ApiErrorResponse = {
    success: false,
    error: {
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message:
        env.NODE_ENV === "production"
          ? "An unexpected internal error occurred"
          : errorMessage,
      requestId,
    },
  };
  res.status(500).json(body);
}
