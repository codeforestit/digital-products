import type { AdminRole } from "@digital-product/shared";
import { AuditLogModel } from "./auditLog.model";

export interface RecordAuditParams {
  actorId: string;
  actorRole: AdminRole;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: unknown;
  ip?: string | null;
}

export async function recordAuditLog(params: RecordAuditParams): Promise<void> {
  await AuditLogModel.create({
    actorId: params.actorId,
    actorRole: params.actorRole,
    action: params.action,
    targetType: params.targetType,
    targetId: params.targetId ?? null,
    metadata: params.metadata ?? null,
    ip: params.ip ?? null,
  });
}

export interface ListAuditLogsQuery {
  actorId?: string;
  action?: string;
  page?: number;
  limit?: number;
}

export async function listAuditLogs(query: ListAuditLogsQuery) {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(100, Math.max(1, query.limit ?? 20));
  const filter: Record<string, unknown> = {};

  if (query.actorId) filter.actorId = query.actorId;
  if (query.action) filter.action = query.action;

  const [items, total] = await Promise.all([
    AuditLogModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("actorId", "name email role")
      .lean(),
    AuditLogModel.countDocuments(filter),
  ]);

  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}
