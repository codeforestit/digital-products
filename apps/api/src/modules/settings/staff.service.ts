import { ERROR_CODES, type AdminRole } from "@digital-product/shared";
import { AdminModel } from "../auth/admin.model";
import { SessionModel } from "../auth/session.model";
import { hashPassword } from "../../utils/crypto";
import { ConflictError, NotFoundError } from "../../utils/errors";
import { recordAuditLog } from "./audit.service";

export async function listStaffAccounts() {
  return AdminModel.find({})
    .select("-passwordHash")
    .sort({ createdAt: -1 })
    .lean();
}

export async function createStaffAccount(params: {
  name: string;
  email: string;
  password: string;
  role: "staff_verifier";
  actorId: string;
  actorRole: AdminRole;
  ip?: string | null;
}) {
  const existing = await AdminModel.findOne({ email: params.email }).lean();
  if (existing) {
    throw new ConflictError(ERROR_CODES.VALIDATION_ERROR, "Admin/Staff email already exists");
  }

  const passwordHash = await hashPassword(params.password);
  const created = await AdminModel.create({
    name: params.name,
    email: params.email,
    passwordHash,
    role: params.role,
    isActive: true,
    tokenVersion: 0,
  });

  await recordAuditLog({
    actorId: params.actorId,
    actorRole: params.actorRole,
    action: "STAFF_CREATED",
    targetType: "admin",
    targetId: String(created._id),
    metadata: { email: created.email, role: created.role },
    ip: params.ip ?? null,
  });

  return {
    _id: String(created._id),
    name: created.name,
    email: created.email,
    role: created.role,
    isActive: created.isActive,
    tokenVersion: created.tokenVersion,
    createdAt: created.createdAt,
  };
}

export async function updateStaffAccount(params: {
  staffId: string;
  name?: string;
  email?: string;
  avatarUrl?: string | null;
  phone?: string | null;
  designation?: string | null;
  bio?: string | null;
  isActive?: boolean;
  resetPassword?: string;
  actorId: string;
  actorRole: AdminRole;
  ip?: string | null;
}) {
  const updateFields: Record<string, unknown> = {};
  let shouldRevoke = false;

  if (typeof params.name === "string" && params.name.trim()) {
    updateFields.name = params.name.trim();
  }

  if (params.avatarUrl !== undefined) {
    updateFields.avatarUrl = params.avatarUrl ? params.avatarUrl.trim() : null;
  }

  if (params.phone !== undefined) {
    updateFields.phone = params.phone && params.phone.trim() ? params.phone.trim() : null;
  }

  if (params.designation !== undefined) {
    updateFields.designation =
      params.designation && params.designation.trim() ? params.designation.trim() : null;
  }

  if (params.bio !== undefined) {
    updateFields.bio = params.bio && params.bio.trim() ? params.bio.trim() : null;
  }

  if (typeof params.email === "string" && params.email.trim()) {
    const normalizedEmail = params.email.toLowerCase().trim();
    const conflict = await AdminModel.findOne({
      email: normalizedEmail,
      _id: { $ne: params.staffId },
    })
      .select("_id")
      .lean();
    if (conflict) {
      throw new ConflictError(ERROR_CODES.VALIDATION_ERROR, "Another admin with this email already exists");
    }
    updateFields.email = normalizedEmail;
  }

  if (typeof params.isActive === "boolean") {
    updateFields.isActive = params.isActive;
    if (!params.isActive) {
      shouldRevoke = true;
    }
  }

  if (params.resetPassword) {
    updateFields.passwordHash = await hashPassword(params.resetPassword);
    shouldRevoke = true;
  }

  const updateQuery: Record<string, unknown> = { $set: updateFields };
  if (shouldRevoke) {
    updateQuery.$inc = { tokenVersion: 1 };
  }

  const updated = await AdminModel.findByIdAndUpdate(params.staffId, updateQuery, { new: true })
    .select("-passwordHash")
    .lean();

  if (!updated) {
    throw new NotFoundError("Staff account not found");
  }

  if (shouldRevoke) {
    await SessionModel.updateMany(
      { userId: updated._id, userType: "admin" },
      { $set: { isRevoked: true } }
    );
  }

  await recordAuditLog({
    actorId: params.actorId,
    actorRole: params.actorRole,
    action: "STAFF_UPDATED",
    targetType: "admin",
    targetId: String(updated._id),
    metadata: {
      ...(typeof params.isActive === "boolean" ? { isActive: params.isActive } : {}),
      ...(params.resetPassword ? { passwordReset: true } : {}),
      revokedSessions: shouldRevoke,
    },
    ip: params.ip ?? null,
  });

  return updated;
}
