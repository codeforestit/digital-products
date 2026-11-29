import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { requireAdmin } from "../../middlewares/auth.middleware";
import { validate } from "../../middlewares/validate.middleware";
import { getRoasAttributionAnalytics } from "./roasAnalytics.service";
import {
  getDashboardKpisHandler,
  getSettingsHandler,
  getTrackingFunnelHandler,
  listCapiEventLogsHandler,
  retryDlqJobHandler,
  updateSettingsHandler,
} from "./adminAnalytics.controller";

export const adminDashboardRouter = Router();
adminDashboardRouter.use(requireAdmin(["super_admin"]));
adminDashboardRouter.get("/kpis", getDashboardKpisHandler);

export const adminTrackingRouter = Router();
adminTrackingRouter.use(requireAdmin(["super_admin"]));
adminTrackingRouter.get("/funnel", getTrackingFunnelHandler);
adminTrackingRouter.get("/capi-logs", listCapiEventLogsHandler);

export const adminQueuesRouter = Router();
adminQueuesRouter.use(requireAdmin(["super_admin"]));
adminQueuesRouter.post(
  "/dlq/:jobId/retry",
  validate({ body: z.object({ queue: z.enum(["email", "capi"]) }) }),
  retryDlqJobHandler
);

export const adminSettingsRouter = Router();
adminSettingsRouter.use(requireAdmin(["super_admin"]));
adminSettingsRouter.get("/", getSettingsHandler);
adminSettingsRouter.put("/", updateSettingsHandler);

export const adminAnalyticsRouter = Router();
adminAnalyticsRouter.use(requireAdmin(["super_admin"]));
adminAnalyticsRouter.get("/roas", async (req: Request, res: Response) => {
  const days = req.query.days ? Number(req.query.days) : 30;
  const adSpendBdt = req.query.adSpend ? Number(req.query.adSpend) : 0;
  const data = await getRoasAttributionAnalytics({ days, adSpendBdt });
  res.json({ success: true, data });
});
