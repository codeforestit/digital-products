import { Router } from "express";
import {
  createProductSchema,
  presignUploadSchema,
  updateProductSchema,
} from "@digital-product/shared";
import { requireAdmin } from "../../middlewares/auth.middleware";
import { validate } from "../../middlewares/validate.middleware";
import {
  createProductHandler,
  deleteProductHandler,
  listAdminProductsHandler,
  presignUploadHandler,
  updateProductHandler,
} from "./catalog.controller";
import { notifyBuyersHandler } from "../emails/lifecycle.routes";
import { handleLocalFileUploadStream } from "../../adapters/localStorage.adapter";

export const adminProductsRouter = Router();
adminProductsRouter.use(requireAdmin(["super_admin"]));

adminProductsRouter.get("/", listAdminProductsHandler);
adminProductsRouter.post("/", validate({ body: createProductSchema }), createProductHandler);
adminProductsRouter.patch("/:id", validate({ body: updateProductSchema }), updateProductHandler);
adminProductsRouter.delete("/:id", deleteProductHandler);
adminProductsRouter.post("/:id/notify-buyers", notifyBuyersHandler);

export const adminUploadsRouter = Router();
adminUploadsRouter.use(requireAdmin(["super_admin"]));
adminUploadsRouter.post("/presign", validate({ body: presignUploadSchema }), presignUploadHandler);
adminUploadsRouter.put("/local", handleLocalFileUploadStream);
