import { Router } from "express";
import { refundOrderSchema, rejectOrderSchema } from "@digital-product/shared";
import { requireAdmin } from "../../middlewares/auth.middleware";
import { validate } from "../../middlewares/validate.middleware";
import {
  approveOrderHandler,
  listAdminOrdersHandler,
  refundOrderHandler,
  rejectOrderHandler,
} from "./adminOrder.controller";

export const adminOrdersRouter = Router();

adminOrdersRouter.get("/", requireAdmin(["super_admin", "staff_verifier"]), listAdminOrdersHandler);
adminOrdersRouter.post(
  "/:id/approve",
  requireAdmin(["super_admin", "staff_verifier"]),
  approveOrderHandler
);
adminOrdersRouter.post(
  "/:id/reject",
  requireAdmin(["super_admin", "staff_verifier"]),
  validate({ body: rejectOrderSchema }),
  rejectOrderHandler
);
adminOrdersRouter.post(
  "/:id/refund",
  requireAdmin(["super_admin"]),
  validate({ body: refundOrderSchema }),
  refundOrderHandler
);
