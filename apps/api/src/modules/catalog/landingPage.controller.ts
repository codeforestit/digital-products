import type { Request, Response } from "express";
import type { ApiResponse } from "@digital-product/shared";
import {
  createLandingPage,
  deleteLandingPage,
  getPublicLandingPageBySlug,
  listAdminLandingPages,
  listPublicLandingPages,
  updateLandingPage,
} from "./landingPage.service";

export async function getPublicLandingPageHandler(req: Request, res: Response): Promise<void> {
  const landingPage = await getPublicLandingPageBySlug(String(req.params.slug));
  const response: ApiResponse<{ landingPage: typeof landingPage }> = {
    success: true,
    data: { landingPage },
  };
  res.status(200).json(response);
}

export async function listPublicLandingPagesHandler(_req: Request, res: Response): Promise<void> {
  const items = await listPublicLandingPages();
  const response: ApiResponse<{ items: typeof items }> = {
    success: true,
    data: { items },
  };
  res.status(200).json(response);
}

export async function listAdminLandingPagesHandler(req: Request, res: Response): Promise<void> {
  const result = await listAdminLandingPages({
    page: req.query.page ? Number(req.query.page) : 1,
    limit: req.query.limit ? Number(req.query.limit) : 20,
  });
  const response: ApiResponse<typeof result> = { success: true, data: result };
  res.status(200).json(response);
}

export async function createLandingPageHandler(req: Request, res: Response): Promise<void> {
  const landingPage = await createLandingPage(req.body, {
    actorId: req.admin!._id,
    actorRole: req.admin!.role,
    ip: req.ip ?? null,
  });
  const response: ApiResponse<{ landingPage: typeof landingPage }> = {
    success: true,
    data: { landingPage },
  };
  res.status(201).json(response);
}

export async function updateLandingPageHandler(req: Request, res: Response): Promise<void> {
  const landingPage = await updateLandingPage(String(req.params.id), req.body, {
    actorId: req.admin!._id,
    actorRole: req.admin!.role,
    ip: req.ip ?? null,
  });
  const response: ApiResponse<{ landingPage: typeof landingPage }> = {
    success: true,
    data: { landingPage },
  };
  res.status(200).json(response);
}

export async function deleteLandingPageHandler(req: Request, res: Response): Promise<void> {
  await deleteLandingPage(String(req.params.id), {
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
