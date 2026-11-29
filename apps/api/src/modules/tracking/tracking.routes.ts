import { Router } from "express";
import { trackEventSchema } from "@digital-product/shared";
import { createRateLimiter } from "../../middlewares/rateLimit.middleware";
import { validate } from "../../middlewares/validate.middleware";
import { trackEventHandler } from "./tracking.controller";

export const publicTrackRouter = Router();

const trackRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 120,
  keyPrefix: "track",
});

publicTrackRouter.post(
  "/",
  trackRateLimiter,
  validate({ body: trackEventSchema }),
  trackEventHandler
);
