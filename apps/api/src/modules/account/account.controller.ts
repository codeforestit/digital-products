import type { Request, Response } from "express";
import { z } from "zod";
import {
  generateOrderReceiptPdf,
  getCustomerCart,
  getCustomerProfile,
  listCustomerDownloads,
  listCustomerOrders,
  requestDownloadRegeneration,
  resolveCustomerDownloadById,
  submitVerifiedReview,
  syncCustomerCart,
  unsubscribeByToken,
  updateCustomerProfile,
} from "./account.service";
import { ValidationError } from "../../utils/errors";

const syncCartSchema = z.object({
  productIds: z.array(z.string().min(1)).max(50),
});

const reviewSchema = z.object({
  productId: z.string().min(1),
  orderId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(3).max(2000),
});

const updateProfileSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  phone: z.string().min(6).max(20).optional(),
  preferredLocale: z.enum(["en", "bn"]).optional(),
  marketingOptIn: z.boolean().optional(),
});

export async function listOrdersHandler(req: Request, res: Response) {
  const result = await listCustomerOrders(req.customer!._id);
  res.json(result);
}

export async function downloadOrderReceiptHandler(req: Request, res: Response) {
  const pdfBuffer = await generateOrderReceiptPdf(
    req.customer!._id,
    String(req.params.orderNumber ?? "")
  );

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="receipt-${String(req.params.orderNumber ?? "order")}.pdf"`
  );
  res.setHeader("Content-Length", String(pdfBuffer.length));
  res.send(pdfBuffer);
}

export async function listDownloadsHandler(req: Request, res: Response) {
  const result = await listCustomerDownloads(req.customer!._id);
  res.json(result);
}

export async function getCustomerDownloadUrlHandler(req: Request, res: Response) {
  const result = await resolveCustomerDownloadById(
    req.customer!._id,
    String(req.params.tokenId ?? "")
  );
  res.json(result);
}

export async function requestRegenerationHandler(req: Request, res: Response) {
  const result = await requestDownloadRegeneration(
    req.customer!._id,
    String(req.params.tokenId ?? "")
  );
  res.json(result);
}

export async function getCartHandler(req: Request, res: Response) {
  const result = await getCustomerCart(req.customer!._id);
  res.json(result);
}

export async function syncCartHandler(req: Request, res: Response) {
  const parsed = syncCartSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ValidationError("Invalid cart payload");
  }
  const result = await syncCustomerCart(req.customer!._id, parsed.data.productIds);
  res.json(result);
}

export async function submitReviewHandler(req: Request, res: Response) {
  const parsed = reviewSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ValidationError("Invalid review payload");
  }
  const result = await submitVerifiedReview(req.customer!._id, parsed.data);
  res.status(201).json(result);
}

export async function getProfileHandler(req: Request, res: Response) {
  const result = await getCustomerProfile(req.customer!._id);
  res.json(result);
}

export async function updateProfileHandler(req: Request, res: Response) {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ValidationError("Invalid profile payload");
  }
  const result = await updateCustomerProfile(req.customer!._id, parsed.data);
  res.json(result);
}

export async function unsubscribeHandler(req: Request, res: Response) {
  const token = typeof req.query.token === "string" ? req.query.token : "";
  const result = await unsubscribeByToken(token);
  res.json(result);
}
