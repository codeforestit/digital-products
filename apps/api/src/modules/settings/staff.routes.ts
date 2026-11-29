import { Router } from "express";
import { createStaffSchema, updateStaffSchema } from "@digital-product/shared";
import { requireAdmin } from "../../middlewares/auth.middleware";
import { validate } from "../../middlewares/validate.middleware";
import {
  createStaffHandler,
  getStaffListHandler,
  updateStaffHandler,
} from "./staff.controller";

export const staffRouter = Router();

staffRouter.use(requireAdmin(["super_admin"]));

staffRouter.get("/", getStaffListHandler);
staffRouter.post("/", validate({ body: createStaffSchema }), createStaffHandler);
staffRouter.patch("/:id", validate({ body: updateStaffSchema }), updateStaffHandler);
