import { Router } from "express";
import { resolveDownloadHandler } from "./download.controller";
import { handleLocalFileDownload } from "../../adapters/localStorage.adapter";

export const publicDownloadsRouter = Router();

publicDownloadsRouter.get("/local-file", handleLocalFileDownload);
publicDownloadsRouter.get("/:token", resolveDownloadHandler);
