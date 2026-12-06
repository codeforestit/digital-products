import type { Request, Response } from "express";
import type { ApiResponse } from "@digital-product/shared";
import { env } from "../../config/env";
import {
  forgotAdminPassword,
  loginAdmin,
  logoutAdmin,
  refreshAdminSession,
  resetAdminPassword,
} from "./adminAuth.service";

const COOKIE_BASE = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

function setAdminAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  res.cookie("admin_access_token", accessToken, {
    ...COOKIE_BASE,
    maxAge: 60 * 60 * 1000, // 1 hour
  });
  res.cookie("admin_refresh_token", refreshToken, {
    ...COOKIE_BASE,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });
}

function clearAdminAuthCookies(res: Response): void {
  res.clearCookie("admin_access_token", COOKIE_BASE);
  res.clearCookie("admin_refresh_token", COOKIE_BASE);
}

export async function loginAdminHandler(req: Request, res: Response): Promise<void> {
  const result = await loginAdmin({
    email: req.body.email,
    password: req.body.password,
    userAgent: req.header("user-agent") ?? null,
    ip: req.ip ?? null,
  });

  setAdminAuthCookies(res, result.accessToken, result.refreshToken);

  const response: ApiResponse<{ admin: typeof result.admin }> = {
    success: true,
    data: { admin: result.admin },
  };
  res.status(200).json(response);
}

export async function refreshAdminHandler(req: Request, res: Response): Promise<void> {
  const rawRefreshToken = req.cookies?.admin_refresh_token as string | undefined;
  const result = await refreshAdminSession({
    rawRefreshToken,
    userAgent: req.header("user-agent") ?? null,
    ip: req.ip ?? null,
  });

  setAdminAuthCookies(res, result.accessToken, result.refreshToken);

  const response: ApiResponse<{ refreshed: boolean }> = {
    success: true,
    data: { refreshed: true },
  };
  res.status(200).json(response);
}

export async function logoutAdminHandler(req: Request, res: Response): Promise<void> {
  const rawRefreshToken = req.cookies?.admin_refresh_token as string | undefined;
  await logoutAdmin(rawRefreshToken);
  clearAdminAuthCookies(res);

  const response: ApiResponse<{ loggedOut: boolean }> = {
    success: true,
    data: { loggedOut: true },
  };
  res.status(200).json(response);
}

export async function forgotAdminPasswordHandler(req: Request, res: Response): Promise<void> {
  await forgotAdminPassword(req.body.email);
  const response: ApiResponse<{ sent: boolean }> = {
    success: true,
    data: { sent: true },
  };
  res.status(200).json(response);
}

export async function resetAdminPasswordHandler(req: Request, res: Response): Promise<void> {
  await resetAdminPassword({
    token: req.body.token,
    newPassword: req.body.newPassword,
    ip: req.ip ?? null,
  });
  clearAdminAuthCookies(res);

  const response: ApiResponse<{ reset: boolean }> = {
    success: true,
    data: { reset: true },
  };
  res.status(200).json(response);
}

export async function getAdminMeHandler(req: Request, res: Response): Promise<void> {
  const admin = req.admin!;
  const response: ApiResponse<{
    admin: {
      _id: string;
      name: string;
      email: string;
      role: typeof admin.role;
      avatarUrl?: string | null;
      designation?: string | null;
    };
  }> = {
    success: true,
    data: {
      admin: {
        _id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        avatarUrl: admin.avatarUrl ?? null,
        designation: admin.designation ?? null,
      },
    },
  };
  res.status(200).json(response);
}
