import type { Request, Response } from "express";
import type { ApiResponse, QueryProductsInput } from "@digital-product/shared";
import { createPresignedUploadUrl } from "../../adapters/r2.adapter";
import {
  createProduct,
  deleteProduct,
  getPublicProductBySlug,
  listAdminProducts,
  listPublicProducts,
  updateProduct,
} from "./catalog.service";

export async function presignUploadHandler(req: Request, res: Response): Promise<void> {
  const result = await createPresignedUploadUrl(req.body);
  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };
  res.status(200).json(response);
}

export async function listAdminProductsHandler(req: Request, res: Response): Promise<void> {
  const result = await listAdminProducts({
    page: req.query.page ? Number(req.query.page) : 1,
    limit: req.query.limit ? Number(req.query.limit) : 20,
    q: req.query.q as string | undefined,
    category: req.query.category as string | undefined,
    productType: req.query.productType as "single" | "bundle" | undefined,
  });

  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };
  res.status(200).json(response);
}

export async function createProductHandler(req: Request, res: Response): Promise<void> {
  const product = await createProduct(req.body, {
    actorId: req.admin!._id,
    actorRole: req.admin!.role,
    ip: req.ip ?? null,
  });

  const response: ApiResponse<{ product: typeof product }> = {
    success: true,
    data: { product },
  };
  res.status(201).json(response);
}

export async function updateProductHandler(req: Request, res: Response): Promise<void> {
  const product = await updateProduct(String(req.params.id), req.body, {
    actorId: req.admin!._id,
    actorRole: req.admin!.role,
    ip: req.ip ?? null,
  });

  const response: ApiResponse<{ product: typeof product }> = {
    success: true,
    data: { product },
  };
  res.status(200).json(response);
}

export async function deleteProductHandler(req: Request, res: Response): Promise<void> {
  await deleteProduct(String(req.params.id), {
    actorId: req.admin!._id,
    actorRole: req.admin!.role,
    ip: req.ip ?? null,
  });

  const response: ApiResponse<{ deleted: boolean }> = {
    success: true,
    data: { deleted: true },
  };
  res.status(200).json(response);
}

export async function listPublicProductsHandler(req: Request, res: Response): Promise<void> {
  const result = await listPublicProducts(req.query as unknown as QueryProductsInput);
  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };
  res.status(200).json(response);
}

export async function getPublicProductBySlugHandler(req: Request, res: Response): Promise<void> {
  const product = await getPublicProductBySlug(String(req.params.slug));
  const response: ApiResponse<{ product: typeof product }> = {
    success: true,
    data: { product },
  };
  res.status(200).json(response);
}
