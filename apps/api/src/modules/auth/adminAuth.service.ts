import mongoose from "mongoose";
import { ERROR_CODES, type AdminRole } from "@digital-product/shared";
import { AdminModel } from "./admin.model";
import { SessionModel } from "./session.model";
import { AuthTokenModel } from "./authToken.model";
import { logger } from "../../config/logger";
import {
  generateRandomToken,
  hashPassword,
  hashToken,
  signAdminAccessToken,
  signAdminRefreshToken,
  verifyAdminRefreshToken,
  verifyPassword,
} from "../../utils/crypto";
import { UnauthorizedError } from "../../utils/errors";
import { recordAuditLog } from "../settings/audit.service";

const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 15 * 60 * 1000;

export interface AdminLoginResult {
  admin: {
    _id: string;
    name: string;
    email: string;
    role: AdminRole;
  };
  accessToken: string;
  refreshToken: string;
}

export async function loginAdmin(params: {
  email: string;
  password: string;
  userAgent?: string | null;
  ip?: string | null;
}): Promise<AdminLoginResult> {
  const admin = await AdminModel.findOne({ email: params.email });
  if (!admin || !admin.isActive) {
    throw new UnauthorizedError(ERROR_CODES.AUTH_REQUIRED, "Invalid email or password");
  }

  const isMatch = await verifyPassword(params.password, admin.passwordHash);
  if (!isMatch) {
    throw new UnauthorizedError(ERROR_CODES.AUTH_REQUIRED, "Invalid email or password");
  }

  const sessionId = new mongoose.Types.ObjectId();
  const refreshToken = signAdminRefreshToken({
    sub: String(admin._id),
    sessionId: String(sessionId),
  });

  await SessionModel.create({
    _id: sessionId,
    userId: admin._id,
    userType: "admin",
    refreshTokenHash: hashToken(refreshToken),
    userAgent: params.userAgent ?? null,
    ip: params.ip ?? null,
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    isRevoked: false,
  });

  admin.lastLogin = new Date();
  await admin.save();

  const accessToken = signAdminAccessToken({
    sub: String(admin._id),
    role: admin.role,
    tokenVersion: admin.tokenVersion,
  });

  return {
    admin: {
      _id: String(admin._id),
      name: admin.name,
      email: admin.email,
      role: admin.role,
    },
    accessToken,
    refreshToken,
  };
}

export async function refreshAdminSession(params: {
  rawRefreshToken?: string;
  userAgent?: string | null;
  ip?: string | null;
}): Promise<{ accessToken: string; refreshToken: string }> {
  if (!params.rawRefreshToken) {
    throw new UnauthorizedError(ERROR_CODES.AUTH_REQUIRED, "Refresh token required");
  }

  let payload;
  try {
    payload = verifyAdminRefreshToken(params.rawRefreshToken);
  } catch {
    throw new UnauthorizedError(ERROR_CODES.TOKEN_EXPIRED, "Invalid or expired refresh token");
  }

  const tokenHash = hashToken(params.rawRefreshToken);
  const existingSession = await SessionModel.findOne({
    refreshTokenHash: tokenHash,
    userType: "admin",
  });

  if (!existingSession) {
    throw new UnauthorizedError(ERROR_CODES.TOKEN_REVOKED, "Session not found");
  }

  // Reuse detection: if a previously rotated/revoked refresh token is presented, revoke all sessions for this admin
  if (existingSession.isRevoked) {
    await SessionModel.updateMany(
      { userId: existingSession.userId, userType: "admin" },
      { $set: { isRevoked: true } }
    );
    logger.warn("Admin refresh token reuse detected; all sessions revoked", {
      adminId: String(existingSession.userId),
    });
    throw new UnauthorizedError(ERROR_CODES.TOKEN_REVOKED, "Refresh token reuse detected");
  }

  if (existingSession.expiresAt.getTime() <= Date.now()) {
    throw new UnauthorizedError(ERROR_CODES.TOKEN_EXPIRED, "Refresh token expired");
  }

  const admin = await AdminModel.findById(payload.sub);
  if (!admin || !admin.isActive) {
    throw new UnauthorizedError(ERROR_CODES.TOKEN_REVOKED, "Admin account is disabled");
  }

  // Rotate: revoke old session and create a new session
  existingSession.isRevoked = true;
  await existingSession.save();

  const newSessionId = new mongoose.Types.ObjectId();
  const newRefreshToken = signAdminRefreshToken({
    sub: String(admin._id),
    sessionId: String(newSessionId),
  });

  await SessionModel.create({
    _id: newSessionId,
    userId: admin._id,
    userType: "admin",
    refreshTokenHash: hashToken(newRefreshToken),
    userAgent: params.userAgent ?? null,
    ip: params.ip ?? null,
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    isRevoked: false,
  });

  const accessToken = signAdminAccessToken({
    sub: String(admin._id),
    role: admin.role,
    tokenVersion: admin.tokenVersion,
  });

  return { accessToken, refreshToken: newRefreshToken };
}

export async function logoutAdmin(rawRefreshToken?: string): Promise<void> {
  if (!rawRefreshToken) return;
  await SessionModel.updateOne(
    { refreshTokenHash: hashToken(rawRefreshToken), userType: "admin" },
    { $set: { isRevoked: true } }
  );
}

export async function forgotAdminPassword(email: string): Promise<void> {
  const admin = await AdminModel.findOne({ email, isActive: true });
  if (!admin) {
    // Silent return to prevent email enumeration
    return;
  }

  const rawToken = generateRandomToken(32);
  await AuthTokenModel.create({
    email: admin.email,
    userType: "admin",
    purpose: "password_reset",
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + RESET_TTL_MS),
    usedAt: null,
  });

  // Step 9 email worker will dispatch the password_reset template using rawToken
  logger.info("Admin password reset token generated", { email: admin.email });
}

export async function resetAdminPassword(params: {
  token: string;
  newPassword: string;
  ip?: string | null;
}): Promise<void> {
  const tokenHash = hashToken(params.token);
  const authToken = await AuthTokenModel.findOne({
    tokenHash,
    userType: "admin",
    purpose: "password_reset",
    usedAt: null,
    expiresAt: { $gt: new Date() },
  });

  if (!authToken) {
    throw new UnauthorizedError(ERROR_CODES.TOKEN_EXPIRED, "Invalid or expired reset token");
  }

  const passwordHash = await hashPassword(params.newPassword);
  const admin = await AdminModel.findOneAndUpdate(
    { email: authToken.email, isActive: true },
    { $set: { passwordHash }, $inc: { tokenVersion: 1 } },
    { new: true }
  );

  if (!admin) {
    throw new UnauthorizedError(ERROR_CODES.TOKEN_REVOKED, "Admin account not found or disabled");
  }

  authToken.usedAt = new Date();
  await authToken.save();

  await SessionModel.updateMany(
    { userId: admin._id, userType: "admin" },
    { $set: { isRevoked: true } }
  );

  await recordAuditLog({
    actorId: String(admin._id),
    actorRole: admin.role,
    action: "ADMIN_PASSWORD_RESET",
    targetType: "admin",
    targetId: String(admin._id),
    ip: params.ip ?? null,
  });
}
