import { Schema, model, type Document, type Types } from "mongoose";
import type { AdminRole } from "@digital-product/shared";

export interface IAuditLog extends Document {
  actorId: Types.ObjectId;
  actorRole: AdminRole;
  action: string;
  targetType: string;
  targetId: string | null;
  metadata: unknown;
  ip: string | null;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: "Admin", required: true },
    actorRole: { type: String, enum: ["super_admin", "staff_verifier"], required: true },
    action: { type: String, required: true },
    targetType: { type: String, required: true },
    targetId: { type: String, default: null },
    metadata: { type: Schema.Types.Mixed, default: null },
    ip: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ actorId: 1, createdAt: -1 });

export const AuditLogModel = model<IAuditLog>("AuditLog", auditLogSchema);
