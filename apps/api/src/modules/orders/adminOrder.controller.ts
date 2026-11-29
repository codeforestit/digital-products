import type { Request, Response } from "express";
import type { ApiResponse } from "@digital-product/shared";
import {
  approveManualOrder,
  listAdminOrders,
  refundOrder,
  rejectManualOrder,
} from "./adminOrder.service";

export async function listAdminOrdersHandler(req: Request, res: Response): Promise<void> {
  const result = await listAdminOrders({
    paymentStatus: req.query.paymentStatus as string | undefined,
    orderStatus: req.query.orderStatus as string | undefined,
    paymentMode: req.query.paymentMode as string | undefined,
    q: req.query.q as string | undefined,
    page: req.query.page ? Number(req.query.page) : 1,
    limit: req.query.limit ? Number(req.query.limit) : 20,
  });

  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };
  res.status(200).json(response);
}

export async function approveOrderHandler(req: Request, res: Response): Promise<void> {
  const order = await approveManualOrder({
    orderId: String(req.params.id),
    actor: {
      actorId: req.admin!._id,
      actorRole: req.admin!.role,
      ip: req.ip ?? null,
    },
  });

  const response: ApiResponse<{ order: typeof order }> = {
    success: true,
    data: { order },
  };
  res.status(200).json(response);
}

export async function rejectOrderHandler(req: Request, res: Response): Promise<void> {
  const order = await rejectManualOrder({
    orderId: String(req.params.id),
    rejectionReason: req.body.rejectionReason,
    actor: {
      actorId: req.admin!._id,
      actorRole: req.admin!.role,
      ip: req.ip ?? null,
    },
  });

  const response: ApiResponse<{ order: typeof order }> = {
    success: true,
    data: { order },
  };
  res.status(200).json(response);
}

export async function refundOrderHandler(req: Request, res: Response): Promise<void> {
  const order = await refundOrder({
    orderId: String(req.params.id),
    reason: req.body.reason,
    actor: {
      actorId: req.admin!._id,
      actorRole: req.admin!.role,
      ip: req.ip ?? null,
    },
  });

  const response: ApiResponse<{ order: typeof order }> = {
    success: true,
    data: { order },
  };
  res.status(200).json(response);
}
