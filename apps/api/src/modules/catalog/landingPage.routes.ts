import { Router } from "express";
import { createLandingPageSchema, updateLandingPageSchema } from "@digital-product/shared";
import { requireAdmin } from "../../middlewares/auth.middleware";
import { validate } from "../../middlewares/validate.middleware";
import {
  createLandingPageHandler,
  deleteLandingPageHandler,
  getPublicLandingPageHandler,
  listAdminLandingPagesHandler,
  listPublicLandingPagesHandler,
  updateLandingPageHandler,
} from "./landingPage.controller";

export const publicLandingPagesRouter = Router();
publicLandingPagesRouter.get("/", listPublicLandingPagesHandler);
publicLandingPagesRouter.get("/:slug", getPublicLandingPageHandler);

export const adminLandingPagesRouter = Router();
adminLandingPagesRouter.use(requireAdmin(["super_admin"]));
adminLandingPagesRouter.get("/", listAdminLandingPagesHandler);
adminLandingPagesRouter.post("/", validate({ body: createLandingPageSchema }), createLandingPageHandler);
adminLandingPagesRouter.patch("/:id", validate({ body: updateLandingPageSchema }), updateLandingPageHandler);
adminLandingPagesRouter.delete("/:id", deleteLandingPageHandler);
