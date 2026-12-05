import type { Request, Response } from "express";
import type { ApiResponse } from "@digital-product/shared";
import { createStaffAccount, listStaffAccounts, updateStaffAccount } from "./staff.service";

export async function getStaffListHandler(_req: Request, res: Response): Promise<void> {
  const items = await listStaffAccounts();
  const response: ApiResponse<{ items: typeof items }> = {
    success: true,
    data: { items },
  };
  res.status(200).json(response);
}

export async function createStaffHandler(req: Request, res: Response): Promise<void> {
  const staff = await createStaffAccount({
    name: req.body.name,
    email: req.body.email,
    password: req.body.password,
    role: req.body.role ?? "staff_verifier",
    actorId: req.admin!._id,
    actorRole: req.admin!.role,
    ip: req.ip ?? null,
  });

  const response: ApiResponse<{ staff: typeof staff }> = {
    success: true,
    data: { staff },
  };
  res.status(201).json(response);
}

export async function updateStaffHandler(req: Request, res: Response): Promise<void> {
  const staff = await updateStaffAccount({
    staffId: String(req.params.id),
    name: req.body.name,
    email: req.body.email,
    avatarUrl: req.body.avatarUrl,
    phone: req.body.phone,
    designation: req.body.designation,
    bio: req.body.bio,
    isActive: req.body.isActive,
    resetPassword: req.body.resetPassword,
    actorId: req.admin!._id,
    actorRole: req.admin!.role,
    ip: req.ip ?? null,
  });

  const response: ApiResponse<{ staff: typeof staff }> = {
    success: true,
    data: { staff },
  };
  res.status(200).json(response);
}
