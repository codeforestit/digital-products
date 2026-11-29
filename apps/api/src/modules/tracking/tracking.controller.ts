import type { Request, Response } from "express";
import type { ApiResponse } from "@digital-product/shared";
import { ingestTrackEvent } from "./tracking.service";

export async function trackEventHandler(req: Request, res: Response): Promise<void> {
  const result = await ingestTrackEvent(req, res, req.body);
  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };
  res.status(200).json(response);
}
