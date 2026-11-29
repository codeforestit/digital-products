import type { Request, Response } from "express";
import type { ApiResponse } from "@digital-product/shared";
import { env } from "../../config/env";
import {
  forgotCustomerPassword,
  loginCustomer,
  logoutCustomer,
  refreshCustomerSession,
  registerCustomer,
  resetCustomerPassword,
  sendCustomerMagicLink,
  verifyCustomerMagicLink,
} from "./customerAuth.service";

const COOKIE_BASE = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

function setCustomerCookies(res: Response, accessToken: string, refreshToken: string) {
  res.cookie("customer_access_token", accessToken, { ...COOKIE_BASE, maxAge: 15 * 60 * 1000 });
  res.cookie("customer_refresh_token", refreshToken, {
    ...COOKIE_BASE,
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

function clearCustomerCookies(res: Response) {
  res.clearCookie("customer_access_token", COOKIE_BASE);
  res.clearCookie("customer_refresh_token", COOKIE_BASE);
}

export async function registerCustomerHandler(req: Request, res: Response): Promise<void> {
  const result = await registerCustomer(req.body, {
    userAgent: req.header("user-agent") ?? null,
    ip: req.ip ?? null,
  });
  setCustomerCookies(res, result.accessToken, result.refreshToken);
  const response: ApiResponse<{ customer: typeof result.customer }> = {
    success: true,
    data: { customer: result.customer },
  };
  res.status(201).json(response);
}

export async function loginCustomerHandler(req: Request, res: Response): Promise<void> {
  const result = await loginCustomer(req.body, {
    userAgent: req.header("user-agent") ?? null,
    ip: req.ip ?? null,
  });
  setCustomerCookies(res, result.accessToken, result.refreshToken);
  const response: ApiResponse<{ customer: typeof result.customer }> = {
    success: true,
    data: { customer: result.customer },
  };
  res.status(200).json(response);
}

export async function magicLinkHandler(req: Request, res: Response): Promise<void> {
  await sendCustomerMagicLink(req.body.email, req.body.locale);
  const response: ApiResponse<{ sent: boolean }> = { success: true, data: { sent: true } };
  res.status(200).json(response);
}

export async function verifyMagicLinkHandler(req: Request, res: Response): Promise<void> {
  const result = await verifyCustomerMagicLink(req.body.token, {
    userAgent: req.header("user-agent") ?? null,
    ip: req.ip ?? null,
  });
  setCustomerCookies(res, result.accessToken, result.refreshToken);
  const response: ApiResponse<{ customer: typeof result.customer }> = {
    success: true,
    data: { customer: result.customer },
  };
  res.status(200).json(response);
}

export async function forgotCustomerPasswordHandler(req: Request, res: Response): Promise<void> {
  await forgotCustomerPassword(req.body.email);
  const response: ApiResponse<{ sent: boolean }> = { success: true, data: { sent: true } };
  res.status(200).json(response);
}

export async function resetCustomerPasswordHandler(req: Request, res: Response): Promise<void> {
  await resetCustomerPassword(req.body.token, req.body.newPassword);
  clearCustomerCookies(res);
  const response: ApiResponse<{ reset: boolean }> = { success: true, data: { reset: true } };
  res.status(200).json(response);
}

export async function refreshCustomerHandler(req: Request, res: Response): Promise<void> {
  const result = await refreshCustomerSession(req.cookies?.customer_refresh_token as string | undefined);
  setCustomerCookies(res, result.accessToken, result.refreshToken);
  const response: ApiResponse<{ refreshed: boolean }> = { success: true, data: { refreshed: true } };
  res.status(200).json(response);
}

export async function logoutCustomerHandler(req: Request, res: Response): Promise<void> {
  await logoutCustomer(req.cookies?.customer_refresh_token as string | undefined);
  clearCustomerCookies(res);
  const response: ApiResponse<{ loggedOut: boolean }> = { success: true, data: { loggedOut: true } };
  res.status(200).json(response);
}
