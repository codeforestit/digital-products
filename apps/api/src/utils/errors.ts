import { ERROR_CODES, type ApiErrorDetail, type ErrorCode } from "@digital-product/shared";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode | string;
  public readonly isOperational: boolean;
  public readonly details?: ApiErrorDetail[];

  constructor(
    statusCode: number,
    code: ErrorCode | string,
    message: string,
    details?: ApiErrorDetail[]
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ValidationError extends AppError {
  constructor(message = "Invalid input parameters", details?: ApiErrorDetail[]) {
    super(400, ERROR_CODES.VALIDATION_ERROR, message, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(
    code: ErrorCode = ERROR_CODES.AUTH_REQUIRED,
    message = "Authentication required"
  ) {
    super(401, code, message);
  }
}

export class ForbiddenError extends AppError {
  constructor(
    code: ErrorCode = ERROR_CODES.FORBIDDEN_ROLE,
    message = "You do not have permission to perform this action"
  ) {
    super(403, code, message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(404, ERROR_CODES.RESOURCE_NOT_FOUND, message);
  }
}

export class ConflictError extends AppError {
  constructor(
    code: ErrorCode = ERROR_CODES.ORDER_ALREADY_PROCESSED,
    message = "Resource conflict"
  ) {
    super(409, code, message);
  }
}

export class GoneError extends AppError {
  constructor(
    code: ErrorCode = ERROR_CODES.DOWNLOAD_TOKEN_EXPIRED,
    message = "Resource is no longer available"
  ) {
    super(410, code, message);
  }
}

export class RateLimitError extends AppError {
  public readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds = 60, message = "Too many requests, please try again later") {
    super(429, ERROR_CODES.RATE_LIMIT_EXCEEDED, message);
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class BadGatewayError extends AppError {
  constructor(message = "Upstream gateway verification failed") {
    super(502, ERROR_CODES.GATEWAY_VERIFICATION_FAILED, message);
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = "Storage service temporarily unavailable") {
    super(503, ERROR_CODES.STORAGE_UNAVAILABLE, message);
  }
}
