import { Router } from "express";
import { resolveDownloadHandler } from "./download.controller";

export const publicDownloadsRouter = Router();

publicDownloadsRouter.get("/:token", resolveDownloadHandler);
