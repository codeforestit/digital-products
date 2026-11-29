import { Router } from "express";
import { requireAdmin } from "../../middlewares/auth.middleware";
import { getAuditLogsHandler } from "./audit.controller";

export const auditRouter = Router();

auditRouter.use(requireAdmin(["super_admin"]));
auditRouter.get("/", getAuditLogsHandler);
