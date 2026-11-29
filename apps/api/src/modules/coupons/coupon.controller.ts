import type { Request, Response } from "express";
import type { ApiResponse } from "@digital-product/shared";
import {
  createCoupon,
  deleteCoupon,
  listAdminCoupons,
  updateCoupon,
  validateCoupon,
} from "./coupon.service";

export async function validateCouponHandler(req: Request, res: Response): Promise<void> {
  const result = await validateCoupon(req.body);
  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };
  res.status(200).json(response);
}

export async function listAdminCouponsHandler(req: Request, res: Response): Promise<void> {
  const isActive =
    req.query.isActive === "true"
      ? true
      : req.query.isActive === "false"
        ? false
        : undefined;

  const result = await listAdminCoupons({
    page: req.query.page ? Number(req.query.page) : 1,
    limit: req.query.limit ? Number(req.query.limit) : 20,
    q: req.query.q as string | undefined,
    isActive,
  });

  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };
  res.status(200).json(response);
}

export async function createCouponHandler(req: Request, res: Response): Promise<void> {
  const coupon = await createCoupon(req.body, {
    actorId: req.admin!._id,
    actorRole: req.admin!.role,
    ip: req.ip ?? null,
  });

  const response: ApiResponse<{ coupon: typeof coupon }> = {
    success: true,
    data: { coupon },
  };
  res.status(201).json(response);
}

export async function updateCouponHandler(req: Request, res: Response): Promise<void> {
  const coupon = await updateCoupon(String(req.params.id), req.body, {
    actorId: req.admin!._id,
    actorRole: req.admin!.role,
    ip: req.ip ?? null,
  });

  const response: ApiResponse<{ coupon: typeof coupon }> = {
    success: true,
    data: { coupon },
  };
  res.status(200).json(response);
}

export async function deleteCouponHandler(req: Request, res: Response): Promise<void> {
  await deleteCoupon(String(req.params.id), {
    actorId: req.admin!._id,
    actorRole: req.admin!.role,
    ip: req.ip ?? null,
  });

  const response: ApiResponse<{ deleted: boolean }> = {
    success: true,
    data: { deleted: true },
  };
  res.status(200).json(response);
}
