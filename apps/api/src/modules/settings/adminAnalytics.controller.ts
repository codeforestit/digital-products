import type { Request, Response } from "express";
import type { ApiResponse } from "@digital-product/shared";
import {
  getDashboardKpis,
  getMaskedIntegrationSettings,
  getTrackingFunnel,
  listCapiEventLogs,
  retryDlqJob,
  updateIntegrationSettings,
} from "./adminAnalytics.service";

export async function getDashboardKpisHandler(req: Request, res: Response): Promise<void> {
  const data = await getDashboardKpis({
    from: req.query.from as string | undefined,
    to: req.query.to as string | undefined,
  });
  const response: ApiResponse<typeof data> = { success: true, data };
  res.status(200).json(response);
}

export async function getTrackingFunnelHandler(req: Request, res: Response): Promise<void> {
  const data = await getTrackingFunnel({
    from: req.query.from as string | undefined,
    to: req.query.to as string | undefined,
  });
  const response: ApiResponse<typeof data> = { success: true, data };
  res.status(200).json(response);
}

export async function listCapiEventLogsHandler(req: Request, res: Response): Promise<void> {
  const data = await listCapiEventLogs({
    status: req.query.status as string | undefined,
    page: req.query.page ? Number(req.query.page) : 1,
    limit: req.query.limit ? Number(req.query.limit) : 20,
  });
  const response: ApiResponse<typeof data> = { success: true, data };
  res.status(200).json(response);
}

export async function retryDlqJobHandler(req: Request, res: Response): Promise<void> {
  const data = await retryDlqJob({
    jobId: String(req.params.jobId),
    queue: req.body.queue,
    actorId: req.admin!._id,
    actorRole: req.admin!.role,
    ip: req.ip ?? null,
  });
  const response: ApiResponse<typeof data> = { success: true, data };
  res.status(200).json(response);
}

export async function getSettingsHandler(_req: Request, res: Response): Promise<void> {
  const data = await getMaskedIntegrationSettings();
  const response: ApiResponse<typeof data> = { success: true, data };
  res.status(200).json(response);
}

export async function updateSettingsHandler(req: Request, res: Response): Promise<void> {
  const data = await updateIntegrationSettings(req.body, {
    actorId: req.admin!._id,
    actorRole: req.admin!.role,
    ip: req.ip ?? null,
  });
  const response: ApiResponse<typeof data> = { success: true, data };
  res.status(200).json(response);
}
