import { Router } from "express";
import { requireCustomer } from "../../middlewares/customerAuth.middleware";
import {
  downloadOrderReceiptHandler,
  getCartHandler,
  getCustomerDownloadUrlHandler,
  getProfileHandler,
  listDownloadsHandler,
  listOrdersHandler,
  requestRegenerationHandler,
  submitReviewHandler,
  syncCartHandler,
  unsubscribeHandler,
  updateProfileHandler,
} from "./account.controller";

export const accountRouter = Router();

// Public HMAC-signed email unsubscribe link
accountRouter.get("/unsubscribe", unsubscribeHandler);

// All remaining routes require an authenticated customer
accountRouter.use(requireCustomer);

accountRouter.get("/orders", listOrdersHandler);
accountRouter.get("/orders/:orderNumber/receipt", downloadOrderReceiptHandler);
accountRouter.get("/downloads", listDownloadsHandler);
accountRouter.get("/downloads/:tokenId/url", getCustomerDownloadUrlHandler);
accountRouter.post("/downloads/:tokenId/request-regeneration", requestRegenerationHandler);
accountRouter.get("/cart", getCartHandler);
accountRouter.put("/cart", syncCartHandler);
accountRouter.post("/reviews", submitReviewHandler);
accountRouter.get("/profile", getProfileHandler);
accountRouter.patch("/profile", updateProfileHandler);
