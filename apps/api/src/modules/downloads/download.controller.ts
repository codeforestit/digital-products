import type { Request, Response } from "express";
import type { ApiResponse } from "@digital-product/shared";
import {
  regenerateDownloadToken,
  resolveSecureDownload,
  revokeDownloadToken,
} from "./download.service";

export async function resolveDownloadHandler(req: Request, res: Response): Promise<void> {
  const result = await resolveSecureDownload(String(req.params.token));
  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };
  res.status(200).json(response);
}

export async function regenerateDownloadTokenHandler(req: Request, res: Response): Promise<void> {
  const result = await regenerateDownloadToken(String(req.params.tokenId), {
    actorId: req.admin!._id,
    actorRole: req.admin!.role,
    ip: req.ip ?? null,
  });

  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };
  res.status(200).json(response);
}

export async function revokeDownloadTokenHandler(req: Request, res: Response): Promise<void> {
  await revokeDownloadToken(String(req.params.tokenId), {
    actorId: req.admin!._id,
    actorRole: req.admin!.role,
    ip: req.ip ?? null,
  });

  const response: ApiResponse<{ revoked: boolean }> = {
    success: true,
    data: { revoked: true },
  };
  res.status(200).json(response);
}
