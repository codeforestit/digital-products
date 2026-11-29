import { Router } from "express";
import { createCouponSchema, updateCouponSchema } from "@digital-product/shared";
import { requireAdmin } from "../../middlewares/auth.middleware";
import { validate } from "../../middlewares/validate.middleware";
import {
  createCouponHandler,
  deleteCouponHandler,
  listAdminCouponsHandler,
  updateCouponHandler,
} from "./coupon.controller";

export const adminCouponsRouter = Router();
adminCouponsRouter.use(requireAdmin(["super_admin"]));

adminCouponsRouter.get("/", listAdminCouponsHandler);
adminCouponsRouter.post("/", validate({ body: createCouponSchema }), createCouponHandler);
adminCouponsRouter.patch("/:id", validate({ body: updateCouponSchema }), updateCouponHandler);
adminCouponsRouter.delete("/:id", deleteCouponHandler);
