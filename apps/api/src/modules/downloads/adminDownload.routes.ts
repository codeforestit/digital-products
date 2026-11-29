import { Router } from "express";
import { requireAdmin } from "../../middlewares/auth.middleware";
import {
  regenerateDownloadTokenHandler,
  revokeDownloadTokenHandler,
} from "./download.controller";

export const adminDownloadsRouter = Router();
adminDownloadsRouter.use(requireAdmin(["super_admin"]));

adminDownloadsRouter.post("/:tokenId/regenerate", regenerateDownloadTokenHandler);
adminDownloadsRouter.post("/:tokenId/revoke", revokeDownloadTokenHandler);
