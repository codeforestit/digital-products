import type { Request, Response } from "express";
import type { ApiResponse } from "@digital-product/shared";
import { listAuditLogs } from "./audit.service";

export async function getAuditLogsHandler(req: Request, res: Response): Promise<void> {
  const result = await listAuditLogs({
    actorId: req.query.actorId as string | undefined,
    action: req.query.action as string | undefined,
    page: req.query.page ? Number(req.query.page) : 1,
    limit: req.query.limit ? Number(req.query.limit) : 20,
  });

  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };
  res.status(200).json(response);
}
