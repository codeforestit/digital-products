import {
  ERROR_CODES,
  type AdminRole,
  type CreateProductInput,
  type QueryProductsInput,
  type UpdateProductInput,
} from "@digital-product/shared";
import { ProductModel, type IProduct } from "./product.model";
import { ReviewModel } from "./review.model";
import { ConflictError, NotFoundError, ValidationError } from "../../utils/errors";
import { recordAuditLog } from "../settings/audit.service";

export interface ActorContext {
  actorId: string;
  actorRole: AdminRole;
  ip?: string | null;
}

/**
 * Strips private storage keys from public product responses.
 */
export function toPublicProductDTO(doc: Record<string, unknown>) {
  const { fileKey: _stripped, ...safe } = doc;
  return safe;
}

async function validateBundleChildren(
  bundleProductIds: string[],
  selfId?: string
): Promise<void> {
  const uniqueIds = [...new Set(bundleProductIds)];
  if (uniqueIds.length < 2) {
    throw new ValidationError("Bundle products must include at least 2 unique single products");
  }

  if (selfId && uniqueIds.includes(selfId)) {
    throw new ValidationError("A bundle cannot reference itself");
  }

  const children = await ProductModel.find({ _id: { $in: uniqueIds } })
    .select("_id productType")
    .lean();

  if (children.length !== uniqueIds.length) {
    throw new ValidationError("One or more bundleProductIds do not exist");
  }

  const hasNestedBundle = children.some((child) => child.productType !== "single");
  if (hasNestedBundle) {
    throw new ValidationError("Nested bundles are not allowed; all bundle items must be single products");
  }
}

export async function createProduct(input: CreateProductInput, actor: ActorContext) {
  if (input.productType === "bundle") {
    await validateBundleChildren(input.bundleProductIds);
  }

  const created = await ProductModel.create({
    ...input,
    fileKey: input.productType === "single" ? input.fileKey : null,
  });

  await recordAuditLog({
    actorId: actor.actorId,
    actorRole: actor.actorRole,
    action: "PRODUCT_CREATED",
    targetType: "product",
    targetId: String(created._id),
    metadata: { slug: created.slug, productType: created.productType },
    ip: actor.ip ?? null,
  });

  return created.toObject();
}

export async function listAdminProducts(query: {
  page?: number;
  limit?: number;
  q?: string;
  category?: string;
  productType?: "single" | "bundle";
}) {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(50, Math.max(1, query.limit ?? 20));
  const filter: Record<string, unknown> = {};

  if (query.category) filter.category = query.category;
  if (query.productType) filter.productType = query.productType;
  if (query.q) {
    filter.$or = [
      { title: { $regex: query.q, $options: "i" } },
      { titleBn: { $regex: query.q, $options: "i" } },
      { slug: { $regex: query.q, $options: "i" } },
    ];
  }

  const [items, total] = await Promise.all([
    ProductModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    ProductModel.countDocuments(filter),
  ]);

  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function updateProduct(
  id: string,
  input: UpdateProductInput,
  actor: ActorContext
) {
  const existing = await ProductModel.findById(id).lean<IProduct>();
  if (!existing) {
    throw new NotFoundError("Product not found");
  }

  const nextPrice = input.price ?? existing.price;
  const nextDiscountPrice =
    input.discountPrice !== undefined ? input.discountPrice : existing.discountPrice;

  if (nextDiscountPrice != null && nextDiscountPrice >= nextPrice) {
    throw new ValidationError("Discount price must be strictly less than regular price");
  }

  const nextType = input.productType ?? existing.productType;
  const nextBundleIds =
    input.bundleProductIds ?? existing.bundleProductIds.map((objId) => String(objId));

  if (nextType === "bundle") {
    await validateBundleChildren(nextBundleIds, id);
  }

  const nextFileKey = input.fileKey !== undefined ? input.fileKey : existing.fileKey;
  if (nextType === "single" && !nextFileKey) {
    throw new ValidationError("Digital file key is required for single products");
  }

  const updated = await ProductModel.findByIdAndUpdate(
    id,
    { $set: input },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) {
    throw new NotFoundError("Product not found");
  }

  await recordAuditLog({
    actorId: actor.actorId,
    actorRole: actor.actorRole,
    action: "PRODUCT_UPDATED",
    targetType: "product",
    targetId: id,
    metadata: { updatedFields: Object.keys(input) },
    ip: actor.ip ?? null,
  });

  return updated;
}

export async function deleteProduct(id: string, actor: ActorContext): Promise<void> {
  const referencingBundle = await ProductModel.exists({
    productType: "bundle",
    bundleProductIds: id,
    isActive: true,
  });

  if (referencingBundle) {
    throw new ConflictError(
      ERROR_CODES.BUNDLE_PRODUCT_IN_USE,
      "Cannot delete a product referenced by an active bundle"
    );
  }

  const deleted = await ProductModel.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new NotFoundError("Product not found");
  }

  await recordAuditLog({
    actorId: actor.actorId,
    actorRole: actor.actorRole,
    action: "PRODUCT_DELETED",
    targetType: "product",
    targetId: id,
    metadata: { slug: deleted.slug },
    ip: actor.ip ?? null,
  });
}

export async function listPublicProducts(query: QueryProductsInput) {
  const filter: Record<string, unknown> = { isActive: true };

  if (query.category) filter.category = query.category;
  if (query.productType) filter.productType = query.productType;
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    const priceRange: Record<string, number> = {};
    if (query.minPrice !== undefined) priceRange.$gte = query.minPrice;
    if (query.maxPrice !== undefined) priceRange.$lte = query.maxPrice;
    filter.price = priceRange;
  }

  if (query.q) {
    filter.$or = [
      { title: { $regex: query.q, $options: "i" } },
      { titleBn: { $regex: query.q, $options: "i" } },
      { tags: { $regex: query.q, $options: "i" } },
    ];
  }

  const [rawItems, total] = await Promise.all([
    ProductModel.find(filter)
      .select("-fileKey")
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    ProductModel.countDocuments(filter),
  ]);

  return {
    items: rawItems.map((item) => toPublicProductDTO(item as unknown as Record<string, unknown>)),
    total,
    page: query.page,
    limit: query.limit,
    totalPages: Math.ceil(total / query.limit),
  };
}

export async function getPublicProductBySlug(slug: string) {
  const product = await ProductModel.findOne({ slug: slug.toLowerCase(), isActive: true })
    .select("-fileKey")
    .populate(
      "bundleProductIds",
      "_id title titleBn slug price discountPrice thumbnailUrl thumbnailAlt thumbnailAltBn version fileSize"
    )
    .lean();

  if (!product) {
    throw new NotFoundError("Product not found");
  }

  const reviews = await ReviewModel.find({ productId: product._id, isApproved: true })
    .sort({ createdAt: -1 })
    .limit(20)
    .populate("customerId", "name")
    .lean();

  return {
    ...toPublicProductDTO(product as unknown as Record<string, unknown>),
    reviews,
  };
}
