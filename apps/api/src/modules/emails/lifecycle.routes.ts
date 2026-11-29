import { Router, type Request, type Response } from "express";
import { z } from "zod";
import {
  captureAbandonedCheckout,
  notifyProductBuyers,
} from "./lifecycle.service";
import { ValidationError } from "../../utils/errors";

const abandonedCheckoutSchema = z.object({
  customerEmail: z.string().email(),
  customerName: z.string().max(120).nullable().optional(),
  locale: z.enum(["en", "bn"]).optional(),
  productIds: z.array(z.string().min(1)).min(1).max(30),
});

const notifyBuyersSchema = z.object({
  version: z.string().max(40).optional(),
  changelog: z.string().min(3).max(4000),
  changelogBn: z.string().max(4000).optional(),
});

export const abandonedCheckoutsRouter = Router();

abandonedCheckoutsRouter.post("/", async (req: Request, res: Response) => {
  const parsed = abandonedCheckoutSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ValidationError("Invalid abandoned checkout payload");
  }
  const result = await captureAbandonedCheckout(parsed.data);
  res.status(result.debounced ? 200 : 201).json(result);
});

export async function notifyBuyersHandler(req: Request, res: Response) {
  const parsed = notifyBuyersSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ValidationError("Invalid product update notification payload");
  }

  const result = await notifyProductBuyers({
    productId: String(req.params.id ?? ""),
    version: parsed.data.version,
    changelog: parsed.data.changelog,
    changelogBn: parsed.data.changelogBn,
    actor: {
      actorId: req.admin!._id,
      actorRole: req.admin!.role,
      ip: req.ip ?? null,
    },
  });

  res.json(result);
}
