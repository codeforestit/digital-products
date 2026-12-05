import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { ERROR_CODES, type AdminRole } from "@digital-product/shared";
import { AdminModel } from "../modules/auth/admin.model";
import { verifyAdminAccessToken } from "../utils/crypto";
import { ForbiddenError, UnauthorizedError } from "../utils/errors";

export interface AuthenticatedAdmin {
  _id: string;
  email: string;
  name: string;
  role: AdminRole;
  avatarUrl?: string | null;
  designation?: string | null;
  tokenVersion: number;
}

declare global {
  namespace Express {
    interface Request {
      admin?: AuthenticatedAdmin;
    }
  }
}

export function requireAdmin(
  allowedRoles: AdminRole[] = ["super_admin", "staff_verifier"]
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = req.cookies?.admin_access_token as string | undefined;
      if (!token) {
        return next(new UnauthorizedError(ERROR_CODES.AUTH_REQUIRED, "Admin authentication required"));
      }

      let payload;
      try {
        payload = verifyAdminAccessToken(token);
      } catch (err) {
        if (err instanceof jwt.TokenExpiredError) {
          return next(new UnauthorizedError(ERROR_CODES.TOKEN_EXPIRED, "Access token expired"));
        }
        return next(new UnauthorizedError(ERROR_CODES.AUTH_REQUIRED, "Invalid access token"));
      }

      const admin = await AdminModel.findById(payload.sub)
        .select("email name role isActive tokenVersion avatarUrl designation")
        .lean();

      if (!admin || !admin.isActive) {
        return next(new UnauthorizedError(ERROR_CODES.TOKEN_REVOKED, "Admin account is disabled"));
      }

      if (admin.tokenVersion !== payload.tokenVersion) {
        return next(new UnauthorizedError(ERROR_CODES.TOKEN_REVOKED, "Session has been revoked"));
      }

      if (!allowedRoles.includes(admin.role)) {
        return next(new ForbiddenError(ERROR_CODES.FORBIDDEN_ROLE, "Insufficient permissions"));
      }

      req.admin = {
        _id: String(admin._id),
        email: admin.email,
        name: admin.name,
        role: admin.role,
        avatarUrl: admin.avatarUrl ?? null,
        designation: admin.designation ?? null,
        tokenVersion: admin.tokenVersion,
      };

      return next();
    } catch (err) {
      return next(err);
    }
  };
}
