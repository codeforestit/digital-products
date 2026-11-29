import { Router } from "express";
import {
  adminForgotPasswordSchema,
  adminLoginSchema,
  adminResetPasswordSchema,
} from "@digital-product/shared";
import { validate } from "../../middlewares/validate.middleware";
import { createRateLimiter } from "../../middlewares/rateLimit.middleware";
import { requireAdmin } from "../../middlewares/auth.middleware";
import {
  forgotAdminPasswordHandler,
  getAdminMeHandler,
  loginAdminHandler,
  logoutAdminHandler,
  refreshAdminHandler,
  resetAdminPasswordHandler,
} from "./adminAuth.controller";

export const adminAuthRouter = Router();

const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  keyPrefix: "admin_auth",
});

adminAuthRouter.post(
  "/login",
  authRateLimiter,
  validate({ body: adminLoginSchema }),
  loginAdminHandler
);
adminAuthRouter.post("/refresh", refreshAdminHandler);
adminAuthRouter.post("/logout", requireAdmin(), logoutAdminHandler);
adminAuthRouter.post(
  "/forgot-password",
  authRateLimiter,
  validate({ body: adminForgotPasswordSchema }),
  forgotAdminPasswordHandler
);
adminAuthRouter.post(
  "/reset-password",
  validate({ body: adminResetPasswordSchema }),
  resetAdminPasswordHandler
);
adminAuthRouter.get("/me", requireAdmin(), getAdminMeHandler);
