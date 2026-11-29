import { Router } from "express";
import { queryProductsSchema } from "@digital-product/shared";
import { validate } from "../../middlewares/validate.middleware";
import {
  getPublicProductBySlugHandler,
  listPublicProductsHandler,
} from "./catalog.controller";

export const publicCatalogRouter = Router();

publicCatalogRouter.get("/", validate({ query: queryProductsSchema }), listPublicProductsHandler);
publicCatalogRouter.get("/:slug", getPublicProductBySlugHandler);
