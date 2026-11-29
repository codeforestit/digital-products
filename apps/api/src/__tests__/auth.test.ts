import type http from "node:http";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { ERROR_CODES } from "@digital-product/shared";
import { createApp } from "../app";
import { AdminModel } from "../modules/auth/admin.model";
import { SessionModel } from "../modules/auth/session.model";
import { AuthTokenModel } from "../modules/auth/authToken.model";
import { AuditLogModel } from "../modules/settings/auditLog.model";
import {
  decryptSecret,
  encryptSecret,
  hashPassword,
  hashToken,
  signAdminAccessToken,
  signAdminRefreshToken,
  verifyAdminAccessToken,
  verifyPassword,
} from "../utils/crypto";
import { refreshAdminSession, resetAdminPassword } from "../modules/auth/adminAuth.service";

describe("Step 4: Crypto, RBAC Middleware & Admin Auth", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should encrypt and decrypt secrets with AES-256-GCM and reject tampered ciphertext", () => {
    const secret = "EAABsbCS1iHgBA_test_capi_token_12345";
    const encrypted = encryptSecret(secret);
    expect(encrypted.split(":")).toHaveLength(3);
    expect(decryptSecret(encrypted)).toBe(secret);

    const tampered = encrypted.slice(0, -2) + "ff";
    expect(() => decryptSecret(tampered)).toThrow();
  });

  it("should hash/verify passwords and sign/verify admin JWTs", async () => {
    const hash = await hashPassword("StrongPass@123");
    expect(await verifyPassword("StrongPass@123", hash)).toBe(true);
    expect(await verifyPassword("WrongPass", hash)).toBe(false);

    const token = signAdminAccessToken({
      sub: "6744f1a2c8a1b20012345601",
      role: "super_admin",
      tokenVersion: 2,
    });
    const decoded = verifyAdminAccessToken(token);
    expect(decoded.role).toBe("super_admin");
    expect(decoded.tokenVersion).toBe(2);
  });

  describe("requireAdmin RBAC & tokenVersion enforcement", () => {
    let server: http.Server;
    let baseUrl: string;

    beforeEach(async () => {
      const app = createApp();
      await new Promise<void>((resolve) => {
        server = app.listen(0, () => {
          const addr = server.address() as { port: number };
          baseUrl = `http://127.0.0.1:${addr.port}`;
          resolve();
        });
      });
    });

    afterEach(async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    });

    it("should reject unauthenticated requests with 401 AUTH_REQUIRED", async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/admin/me`);
      expect(res.status).toBe(401);
      const json = (await res.json()) as { error: { code: string } };
      expect(json.error.code).toBe(ERROR_CODES.AUTH_REQUIRED);
    });

    it("should reject mismatched tokenVersion with 401 TOKEN_REVOKED", async () => {
      vi.spyOn(AdminModel, "findById").mockReturnValue({
        select: () => ({
          lean: async () => ({
            _id: "6744f1a2c8a1b20012345601",
            email: "staff@test.com",
            name: "Staff",
            role: "staff_verifier",
            isActive: true,
            tokenVersion: 2,
          }),
        }),
      } as never);

      const staleToken = signAdminAccessToken({
        sub: "6744f1a2c8a1b20012345601",
        role: "staff_verifier",
        tokenVersion: 1,
      });

      const res = await fetch(`${baseUrl}/api/v1/auth/admin/me`, {
        headers: { cookie: `admin_access_token=${staleToken}` },
      });
      expect(res.status).toBe(401);
      const json = (await res.json()) as { error: { code: string } };
      expect(json.error.code).toBe(ERROR_CODES.TOKEN_REVOKED);
    });

    it("should block staff_verifier from super_admin routes with 403 FORBIDDEN_ROLE", async () => {
      vi.spyOn(AdminModel, "findById").mockReturnValue({
        select: () => ({
          lean: async () => ({
            _id: "6744f1a2c8a1b20012345602",
            email: "staff@test.com",
            name: "Staff",
            role: "staff_verifier",
            isActive: true,
            tokenVersion: 0,
          }),
        }),
      } as never);

      const staffToken = signAdminAccessToken({
        sub: "6744f1a2c8a1b20012345602",
        role: "staff_verifier",
        tokenVersion: 0,
      });

      const res = await fetch(`${baseUrl}/api/v1/admin/staff`, {
        headers: { cookie: `admin_access_token=${staffToken}` },
      });
      expect(res.status).toBe(403);
      const json = (await res.json()) as { error: { code: string } };
      expect(json.error.code).toBe(ERROR_CODES.FORBIDDEN_ROLE);
    });
  });

  it("should detect refresh token reuse and revoke all admin sessions", async () => {
    const rawRefresh = signAdminRefreshToken({
      sub: "6744f1a2c8a1b20012345601",
      sessionId: "6744f1a2c8a1b20012345999",
    });

    vi.spyOn(SessionModel, "findOne").mockResolvedValue({
      userId: "6744f1a2c8a1b20012345601",
      userType: "admin",
      refreshTokenHash: hashToken(rawRefresh),
      isRevoked: true,
      expiresAt: new Date(Date.now() + 60_000),
    } as never);

    const updateManySpy = vi
      .spyOn(SessionModel, "updateMany")
      .mockResolvedValue({ modifiedCount: 2 } as never);

    await expect(refreshAdminSession({ rawRefreshToken: rawRefresh })).rejects.toThrow(
      "Refresh token reuse detected"
    );
    expect(updateManySpy).toHaveBeenCalledWith(
      { userId: "6744f1a2c8a1b20012345601", userType: "admin" },
      { $set: { isRevoked: true } }
    );
  });

  it("should increment tokenVersion and record audit log on password reset", async () => {
    const saveMock = vi.fn().mockResolvedValue(true);
    vi.spyOn(AuthTokenModel, "findOne").mockResolvedValue({
      email: "admin@test.com",
      usedAt: null,
      save: saveMock,
    } as never);

    const adminUpdateSpy = vi.spyOn(AdminModel, "findOneAndUpdate").mockResolvedValue({
      _id: "6744f1a2c8a1b20012345601",
      role: "super_admin",
    } as never);
    vi.spyOn(SessionModel, "updateMany").mockResolvedValue({ modifiedCount: 1 } as never);
    const auditSpy = vi.spyOn(AuditLogModel, "create").mockResolvedValue({} as never);

    await resetAdminPassword({ token: "raw-reset-token", newPassword: "NewStrongPassword@1" });

    expect(adminUpdateSpy).toHaveBeenCalledWith(
      { email: "admin@test.com", isActive: true },
      expect.objectContaining({ $inc: { tokenVersion: 1 } }),
      { new: true }
    );
    expect(saveMock).toHaveBeenCalled();
    expect(auditSpy).toHaveBeenCalledWith(
      expect.objectContaining({ action: "ADMIN_PASSWORD_RESET" })
    );
  });
});
