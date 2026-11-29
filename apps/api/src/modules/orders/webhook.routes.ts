import { Router, type Request, type Response } from "express";
import { uddoktaPayWebhookHandler } from "./order.controller";
import { verifyStripeWebhookSignature } from "./gateways/stripe.adapter";
import { OrderModel } from "./order.model";
import { fulfillOrder } from "./order.service";
import { UnauthorizedError } from "../../utils/errors";
import { ERROR_CODES } from "@digital-product/shared";

export const paymentWebhooksRouter = Router();

paymentWebhooksRouter.post("/uddoktapay", uddoktaPayWebhookHandler);

paymentWebhooksRouter.post("/stripe", async (req: Request, res: Response) => {
  const rawBody = req.rawBody ?? (Buffer.isBuffer(req.body) ? req.body : Buffer.from(""));
  const sig = req.header("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET || "";

  if (!verifyStripeWebhookSignature(rawBody, sig, secret)) {
    throw new UnauthorizedError(ERROR_CODES.AUTH_REQUIRED, "Invalid Stripe signature");
  }

  const event = JSON.parse(rawBody.toString("utf8")) as {
    type?: string;
    data?: {
      object?: {
        id?: string;
        payment_status?: string;
        metadata?: { orderNumber?: string };
      };
    };
  };

  if (
    event.type === "checkout.session.completed" &&
    event.data?.object?.payment_status === "paid" &&
    event.data.object.metadata?.orderNumber
  ) {
    const order = await OrderModel.findOne({
      orderNumber: event.data.object.metadata.orderNumber,
    })
      .select("_id paymentStatus")
      .lean();

    if (order && order.paymentStatus !== "paid") {
      await fulfillOrder({
        orderId: String(order._id),
        gatewayTrxRef: event.data.object.id,
      });
    }
  }

  res.json({ received: true });
});
