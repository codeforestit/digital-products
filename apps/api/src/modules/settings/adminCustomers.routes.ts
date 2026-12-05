import { Router, type Request, type Response } from "express";
import { requireAdmin } from "../../middlewares/auth.middleware";
import { getAdminCustomerDetails, listAdminCustomers } from "./adminCustomers.service";

export const adminCustomersRouter = Router();
adminCustomersRouter.use(requireAdmin(["super_admin"]));

adminCustomersRouter.get("/", async (req: Request, res: Response) => {
  const q = typeof req.query.q === "string" ? req.query.q : undefined;
  const page = req.query.page ? Number(req.query.page) : 1;
  const limit = req.query.limit ? Number(req.query.limit) : 20;
  const data = await listAdminCustomers({ q, page, limit });
  res.json({ success: true, data });
});

adminCustomersRouter.get("/:id", async (req: Request, res: Response) => {
  const data = await getAdminCustomerDetails(String(req.params.id ?? ""));
  res.json({ success: true, data });
});
