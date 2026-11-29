import { Router } from "express";
import {
  customerForgotPasswordSchema,
  customerLoginSchema,
  customerMagicLinkSchema,
  customerMagicLinkVerifySchema,
  customerRegisterSchema,
  customerResetPasswordSchema,
} from "@digital-product/shared";
import { createRateLimiter } from "../../middlewares/rateLimit.middleware";
import { validate } from "../../middlewares/validate.middleware";
import { requireCustomer } from "../../middlewares/customerAuth.middleware";
import {
  forgotCustomerPasswordHandler,
  loginCustomerHandler,
  logoutCustomerHandler,
  magicLinkHandler,
  refreshCustomerHandler,
  registerCustomerHandler,
  resetCustomerPasswordHandler,
  verifyMagicLinkHandler,
} from "./customerAuth.controller";

export const customerAuthRouter = Router();

const customerAuthLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyPrefix: "customer_auth",
});

customerAuthRouter.post(
  "/register",
  customerAuthLimiter,
  validate({ body: customerRegisterSchema }),
  registerCustomerHandler
);
customerAuthRouter.post(
  "/login",
  customerAuthLimiter,
  validate({ body: customerLoginSchema }),
  loginCustomerHandler
);
customerAuthRouter.post(
  "/magic-link",
  customerAuthLimiter,
  validate({ body: customerMagicLinkSchema }),
  magicLinkHandler
);
customerAuthRouter.post(
  "/magic-link/verify",
  validate({ body: customerMagicLinkVerifySchema }),
  verifyMagicLinkHandler
);
customerAuthRouter.post(
  "/forgot-password",
  customerAuthLimiter,
  validate({ body: customerForgotPasswordSchema }),
  forgotCustomerPasswordHandler
);
customerAuthRouter.post(
  "/reset-password",
  validate({ body: customerResetPasswordSchema }),
  resetCustomerPasswordHandler
);
customerAuthRouter.post("/refresh", refreshCustomerHandler);
customerAuthRouter.post("/logout", requireCustomer, logoutCustomerHandler);
