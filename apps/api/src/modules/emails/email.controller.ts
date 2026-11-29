import type { Request, Response } from "express";
import type { ApiResponse } from "@digital-product/shared";
import {
  getEmailTemplate,
  handleBounceWebhook,
  listEmailLogs,
  sendTestEmail,
  upsertEmailTemplate,
} from "./email.service";

export async function getEmailTemplateHandler(req: Request, res: Response): Promise<void> {
  const template = await getEmailTemplate(String(req.params.triggerKey));
  const response: ApiResponse<{ template: typeof template }> = {
    success: true,
    data: { template },
  };
  res.status(200).json(response);
}

export async function updateEmailTemplateHandler(req: Request, res: Response): Promise<void> {
  const template = await upsertEmailTemplate(String(req.params.triggerKey), req.body, {
    actorId: req.admin!._id,
    actorRole: req.admin!.role,
    ip: req.ip ?? null,
  });

  const response: ApiResponse<{ template: typeof template }> = {
    success: true,
    data: { template },
  };
  res.status(200).json(response);
}

export async function sendTestEmailHandler(req: Request, res: Response): Promise<void> {
  const result = await sendTestEmail(String(req.params.triggerKey), req.body);
  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };
  res.status(200).json(response);
}

export async function listEmailLogsHandler(req: Request, res: Response): Promise<void> {
  const result = await listEmailLogs({
    status: req.query.status as string | undefined,
    triggerKey: req.query.triggerKey as string | undefined,
    page: req.query.page ? Number(req.query.page) : 1,
    limit: req.query.limit ? Number(req.query.limit) : 20,
  });

  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };
  res.status(200).json(response);
}

export async function emailBounceWebhookHandler(req: Request, res: Response): Promise<void> {
  const rawBody = req.rawBody ?? (Buffer.isBuffer(req.body) ? req.body : Buffer.from(""));
  const result = await handleBounceWebhook({
    rawBody,
    webhookSecretHeader:
      req.header("x-webhook-secret") || req.header("x-postmark-webhook-token"),
  });

  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };
  res.status(200).json(response);
}
