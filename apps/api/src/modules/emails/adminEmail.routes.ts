import { Router } from "express";
import { sendTestEmailSchema, updateEmailTemplateSchema } from "@digital-product/shared";
import { requireAdmin } from "../../middlewares/auth.middleware";
import { validate } from "../../middlewares/validate.middleware";
import {
  getEmailTemplateHandler,
  listEmailLogsHandler,
  sendTestEmailHandler,
  updateEmailTemplateHandler,
} from "./email.controller";

export const adminEmailTemplatesRouter = Router();
adminEmailTemplatesRouter.use(requireAdmin(["super_admin"]));

adminEmailTemplatesRouter.get("/:triggerKey", getEmailTemplateHandler);
adminEmailTemplatesRouter.put(
  "/:triggerKey",
  validate({ body: updateEmailTemplateSchema }),
  updateEmailTemplateHandler
);
adminEmailTemplatesRouter.post(
  "/:triggerKey/test",
  validate({ body: sendTestEmailSchema }),
  sendTestEmailHandler
);

export const adminEmailLogsRouter = Router();
adminEmailLogsRouter.use(requireAdmin(["super_admin"]));
adminEmailLogsRouter.get("/", listEmailLogsHandler);
