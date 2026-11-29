import { Router } from "express";
import { validateCouponSchema } from "@digital-product/shared";
import { validate } from "../../middlewares/validate.middleware";
import { validateCouponHandler } from "./coupon.controller";

export const publicCouponsRouter = Router();

publicCouponsRouter.post("/validate", validate({ body: validateCouponSchema }), validateCouponHandler);
