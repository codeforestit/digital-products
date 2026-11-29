import type { Request, Response } from "express";
import type { ApiResponse } from "@digital-product/shared";
import {
  createOrder,
  getActivePaymentMethods,
  getOrderByNumber,
  handleUddoktaPayWebhook,
  lookupGuestOrder,
  retryAutomatedPayment,
  revalidateCart,
} from "./order.service";

export async function revalidateCartHandler(req: Request, res: Response): Promise<void> {
  const result = await revalidateCart(req.body.productIds ?? []);
  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };
  res.status(200).json(response);
}

export async function getPaymentMethodsHandler(_req: Request, res: Response): Promise<void> {
  const result = await getActivePaymentMethods();
  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };
  res.status(200).json(response);
}

export async function createOrderHandler(req: Request, res: Response): Promise<void> {
  const result = await createOrder(req.body, {
    sessionId: req.cookies?._fpt_id as string | undefined,
    fbp: req.cookies?._fbp as string | undefined,
    fbc: req.cookies?._fbc as string | undefined,
    clientIp: req.ip ?? undefined,
    userAgent: req.header("user-agent") ?? undefined,
  });

  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };
  res.status(201).json(response);
}

export async function getOrderByNumberHandler(req: Request, res: Response): Promise<void> {
  const accessToken =
    (req.query.accessToken as string | undefined) || req.header("x-order-access-token");

  const result = await getOrderByNumber({
    orderNumber: String(req.params.orderNumber),
    accessToken,
  });

  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };
  res.status(200).json(response);
}

export async function lookupGuestOrderHandler(req: Request, res: Response): Promise<void> {
  const result = await lookupGuestOrder(req.body);
  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };
  res.status(200).json(response);
}

export async function retryAutomatedPaymentHandler(req: Request, res: Response): Promise<void> {
  const accessToken =
    (req.body?.accessToken as string | undefined) ||
    (req.query.accessToken as string | undefined) ||
    req.header("x-order-access-token");

  const result = await retryAutomatedPayment({
    orderNumber: String(req.params.orderNumber),
    accessToken,
  });

  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };
  res.status(200).json(response);
}

export async function uddoktaPayWebhookHandler(req: Request, res: Response): Promise<void> {
  const rawBody = req.rawBody ?? (Buffer.isBuffer(req.body) ? req.body : Buffer.from(""));
  const apiKeyHeader = req.header("rt-uddoktapay-api-key");

  const result = await handleUddoktaPayWebhook({
    rawBody,
    apiKeyHeader,
  });

  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };
  res.status(200).json(response);
}
