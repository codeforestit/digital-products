import type http from "node:http";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import express from "express";
import { z } from "zod";
import { ERROR_CODES } from "@digital-product/shared";
import { parseEnv } from "../config/env";
import { createApp } from "../app";
import { validate } from "../middlewares/validate.middleware";
import { errorMiddleware } from "../middlewares/error.middleware";
import { requestIdMiddleware } from "../middlewares/requestId.middleware";
import { ConflictError } from "../utils/errors";

describe("Step 2: Express Layered Monolith Core", () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    const app = createApp();
    // Mount test routes before 404/error handlers by creating a dedicated test router on a fresh app
    const testApp = express();
    testApp.use(requestIdMiddleware);
    testApp.use(
      "/api/webhooks",
      express.raw({ type: "*/*" }),
      (req, _res, next) => {
        if (Buffer.isBuffer(req.body)) req.rawBody = req.body;
        next();
      }
    );
    testApp.post("/api/webhooks/test", (req, res) => {
      res.json({
        success: true,
        data: {
          isBuffer: Buffer.isBuffer(req.rawBody),
          rawText: req.rawBody?.toString("utf8"),
        },
      });
    });

    testApp.use(express.json());
    testApp.post(
      "/api/v1/test-validate",
      validate({ body: z.object({ phone: z.string().min(11) }) }),
      (req, res) => {
        res.json({ success: true, data: req.body });
      }
    );
    testApp.get("/api/v1/test-dup", (_req, _res, next) => {
      next({ code: 11000, keyPattern: { transactionId: 1 } });
    });
    testApp.get("/api/v1/test-conflict", (_req, _res, next) => {
      next(new ConflictError(ERROR_CODES.ORDER_ALREADY_PROCESSED, "Already processed"));
    });
    testApp.use(app);
    testApp.use(errorMiddleware);

    await new Promise<void>((resolve) => {
      server = testApp.listen(0, () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it("should validate env vars with Zod and reject missing required keys", () => {
    expect(() => parseEnv({ NODE_ENV: "production" })).toThrow("Invalid environment configuration");
  });

  it("should return X-API-Version, X-Request-Id, and health envelope on GET /api/health", async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-api-version")).toBe("1.0.0");
    expect(res.headers.get("x-request-id")).toMatch(/^req_/);

    const json = (await res.json()) as { success: boolean; data: { status: string; mongo: string; redis: string; smtp: string } };
    expect(json.success).toBe(true);
    expect(["ok", "degraded"]).toContain(json.data.status);
    expect(["up", "down"]).toContain(json.data.mongo);
    expect(["up", "down"]).toContain(json.data.redis);
    expect(["configured", "unconfigured"]).toContain(json.data.smtp);
  });

  it("should preserve raw Buffer body on /api/webhooks/*", async () => {
    const payload = JSON.stringify({ trx_id: "ABC123" });
    const res = await fetch(`${baseUrl}/api/webhooks/test`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: payload,
    });
    const json = (await res.json()) as { success: boolean; data: { isBuffer: boolean; rawText: string } };
    expect(json.success).toBe(true);
    expect(json.data.isBuffer).toBe(true);
    expect(json.data.rawText).toBe(payload);
  });

  it("should map ZodError to 400 VALIDATION_ERROR with details", async () => {
    const res = await fetch(`${baseUrl}/api/v1/test-validate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ phone: "123" }),
    });
    expect(res.status).toBe(400);
    const json = (await res.json()) as { success: boolean; error: { code: string; details: Array<{ field?: string }> } };
    expect(json.success).toBe(false);
    expect(json.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(json.error.details[0]?.field).toBe("phone");
  });

  it("should map Mongoose 11000 transactionId error to 409 DUPLICATE_TRX_ID", async () => {
    const res = await fetch(`${baseUrl}/api/v1/test-dup`);
    expect(res.status).toBe(409);
    const json = (await res.json()) as { success: boolean; error: { code: string } };
    expect(json.error.code).toBe(ERROR_CODES.DUPLICATE_TRX_ID);
  });

  it("should map AppError subclasses and 404 routes cleanly", async () => {
    const conflictRes = await fetch(`${baseUrl}/api/v1/test-conflict`);
    expect(conflictRes.status).toBe(409);

    const notFoundRes = await fetch(`${baseUrl}/api/v1/nonexistent`);
    expect(notFoundRes.status).toBe(404);
    const json = (await notFoundRes.json()) as { success: boolean; error: { code: string; requestId: string } };
    expect(json.error.code).toBe(ERROR_CODES.RESOURCE_NOT_FOUND);
    expect(json.error.requestId).toMatch(/^req_/);
  });
});
