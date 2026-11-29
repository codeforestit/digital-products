import { Router } from "express";
import { z } from "zod";
import { createOrderSchema, orderLookupSchema } from "@digital-product/shared";
import { validate } from "../../middlewares/validate.middleware";
import { createRateLimiter } from "../../middlewares/rateLimit.middleware";
import {
  createOrderHandler,
  getOrderByNumberHandler,
  getPaymentMethodsHandler,
  lookupGuestOrderHandler,
  retryAutomatedPaymentHandler,
  revalidateCartHandler,
} from "./order.controller";

export const cartRouter = Router();
cartRouter.post(
  "/revalidate",
  validate({ body: z.object({ productIds: z.array(z.string()).default([]) }) }),
  revalidateCartHandler
);

export const paymentMethodsRouter = Router();
paymentMethodsRouter.get("/", getPaymentMethodsHandler);

export const ordersRouter = Router();

const lookupRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyPrefix: "order_lookup",
});

ordersRouter.post("/", validate({ body: createOrderSchema }), createOrderHandler);
ordersRouter.post(
  "/lookup",
  lookupRateLimiter,
  validate({ body: orderLookupSchema }),
  lookupGuestOrderHandler
);
ordersRouter.get("/:orderNumber", getOrderByNumberHandler);
ordersRouter.post("/:orderNumber/retry-payment", retryAutomatedPaymentHandler);
