import { Router } from "express";
import { emailBounceWebhookHandler } from "./email.controller";

export const emailWebhooksRouter = Router();

emailWebhooksRouter.post("/bounce", emailBounceWebhookHandler);
