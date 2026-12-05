import "express-async-errors";
import express, { Router, type Request, type Response, type NextFunction } from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env";
import { requestIdMiddleware } from "./middlewares/requestId.middleware";
import { errorMiddleware } from "./middlewares/error.middleware";
import { NotFoundError } from "./utils/errors";
import { healthRouter } from "./modules/health/health.routes";
import { adminAuthRouter } from "./modules/auth/adminAuth.routes";
import { customerAuthRouter } from "./modules/auth/customerAuth.routes";
import { accountRouter } from "./modules/account/account.routes";
import { staffRouter } from "./modules/settings/staff.routes";
import { auditRouter } from "./modules/settings/audit.routes";
import { adminCustomersRouter } from "./modules/settings/adminCustomers.routes";
import { publicCatalogRouter } from "./modules/catalog/catalog.routes";
import { adminProductsRouter, adminUploadsRouter } from "./modules/catalog/adminCatalog.routes";
import {
  adminLandingPagesRouter,
  publicLandingPagesRouter,
} from "./modules/catalog/landingPage.routes";
import { publicCouponsRouter } from "./modules/coupons/coupon.routes";
import { adminCouponsRouter } from "./modules/coupons/adminCoupon.routes";
import { cartRouter, ordersRouter, paymentMethodsRouter } from "./modules/orders/order.routes";
import { adminOrdersRouter } from "./modules/orders/adminOrder.routes";
import { paymentWebhooksRouter } from "./modules/orders/webhook.routes";
import { publicDownloadsRouter } from "./modules/downloads/download.routes";
import { adminDownloadsRouter } from "./modules/downloads/adminDownload.routes";
import {
  adminEmailLogsRouter,
  adminEmailTemplatesRouter,
} from "./modules/emails/adminEmail.routes";
import { emailWebhooksRouter } from "./modules/emails/emailWebhook.routes";
import { handlePublicMediaServe } from "./adapters/localStorage.adapter";
import { abandonedCheckoutsRouter } from "./modules/emails/lifecycle.routes";
import { publicTrackRouter } from "./modules/tracking/tracking.routes";
import {
  adminAnalyticsRouter,
  adminDashboardRouter,
  adminQueuesRouter,
  adminSettingsRouter,
  adminTrackingRouter,
} from "./modules/settings/adminAnalytics.routes";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(requestIdMiddleware);

  // Strict CORS restricted to configured Next.js origin
  app.use((req: Request, res: Response, next: NextFunction) => {
    const allowedOrigin = new URL(env.NEXT_PUBLIC_APP_URL).origin;
    const origin = req.header("origin");
    if (origin === allowedOrigin) {
      res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization,X-Request-Id");
    }
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(cookieParser());

  // Mount raw body parser on /api/webhooks/* BEFORE express.json() for HMAC/SNS signature checks
  app.use(
    "/api/webhooks",
    express.raw({ type: "*/*", limit: "1mb" }),
    (req: Request, _res: Response, next: NextFunction) => {
      if (Buffer.isBuffer(req.body)) {
        req.rawBody = req.body;
      }
      next();
    }
  );

  app.use(express.json({ limit: "1mb" }));

  // Unversioned health & webhook mounts
  app.use("/api/health", healthRouter);
  app.use("/api/webhooks/payments", paymentWebhooksRouter);
  app.use("/api/webhooks/email", emailWebhooksRouter);

  // Versioned API v1 router
  const v1Router = Router();
  v1Router.use("/health", healthRouter);
  v1Router.use("/auth/admin", adminAuthRouter);
  v1Router.use("/auth/customer", customerAuthRouter);
  v1Router.use("/account", accountRouter);
  v1Router.use("/products", publicCatalogRouter);
  v1Router.use("/landing-pages", publicLandingPagesRouter);
  v1Router.use("/cart", cartRouter);
  v1Router.use("/payment-methods", paymentMethodsRouter);
  v1Router.use("/orders", ordersRouter);
  v1Router.use("/abandoned-checkouts", abandonedCheckoutsRouter);
  v1Router.use("/downloads", publicDownloadsRouter);
  v1Router.get("/uploads/public/:filename", handlePublicMediaServe);
  v1Router.use("/coupons", publicCouponsRouter);
  v1Router.use("/track", publicTrackRouter);
  v1Router.use("/admin/orders", adminOrdersRouter);
  v1Router.use("/admin/downloads", adminDownloadsRouter);
  v1Router.use("/admin/email-templates", adminEmailTemplatesRouter);
  v1Router.use("/admin/email-logs", adminEmailLogsRouter);
  v1Router.use("/admin/dashboard", adminDashboardRouter);
  v1Router.use("/admin/customers", adminCustomersRouter);
  v1Router.use("/admin/analytics", adminAnalyticsRouter);
  v1Router.use("/admin/tracking", adminTrackingRouter);
  v1Router.use("/admin/queues", adminQueuesRouter);
  v1Router.use("/admin/settings", adminSettingsRouter);
  v1Router.use("/admin/products", adminProductsRouter);
  v1Router.use("/admin/landing-pages", adminLandingPagesRouter);
  v1Router.use("/admin/coupons", adminCouponsRouter);
  v1Router.use("/admin/uploads", adminUploadsRouter);
  v1Router.use("/admin/staff", staffRouter);
  v1Router.use("/admin/audit-logs", auditRouter);
  app.use("/api/v1", v1Router);

  // 404 handler
  app.use((_req: Request, _res: Response, next: NextFunction) => {
    next(new NotFoundError("API endpoint not found"));
  });

  // Centralized error handler
  app.use(errorMiddleware);

  return app;
}

export const app = createApp();
