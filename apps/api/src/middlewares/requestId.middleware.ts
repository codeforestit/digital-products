import crypto from "node:crypto";
import type { Request, Response, NextFunction } from "express";

export const API_VERSION = "1.0.0";

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      rawBody?: Buffer;
    }
  }
}

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incomingId = req.header("x-request-id");
  const requestId =
    incomingId && incomingId.trim().length > 0
      ? incomingId.trim().slice(0, 64)
      : `req_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;

  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  res.setHeader("X-API-Version", API_VERSION);
  next();
}
