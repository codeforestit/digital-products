import type {
  AdminRole,
  CreateLandingPageInput,
  UpdateLandingPageInput,
} from "@digital-product/shared";
import { LandingPageModel } from "./landingPage.model";
import { ProductModel } from "./product.model";
import { recordAuditLog } from "../settings/audit.service";
import { NotFoundError, ValidationError } from "../../utils/errors";
import { toPublicProductDTO } from "./catalog.service";

export interface LandingPageActor {
  actorId: string;
  actorRole: AdminRole;
  ip?: string | null;
}

export async function getPublicLandingPageBySlug(
  slug: string
): Promise<Record<string, unknown>> {
  const lp = await LandingPageModel.findOne({ slug: slug.toLowerCase(), isActive: true })
    .populate("targetProductId", "-fileKey")
    .lean();

  if (!lp) {
    throw new NotFoundError("Landing page not found");
  }

  return {
    ...lp,
    targetProduct: lp.targetProductId
      ? toPublicProductDTO(lp.targetProductId as unknown as Record<string, unknown>)
      : null,
  };
}

export async function listPublicLandingPages() {
  return LandingPageModel.find({ isActive: true, noIndex: false })
    .select("slug updatedAt")
    .lean();
}

export async function listAdminLandingPages(query: { page?: number; limit?: number }) {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(50, Math.max(1, query.limit ?? 20));
  const [items, total] = await Promise.all([
    LandingPageModel.find({})
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("targetProductId", "title slug price discountPrice productType")
      .lean(),
    LandingPageModel.countDocuments({}),
  ]);
  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
}

export async function createLandingPage(input: CreateLandingPageInput, actor: LandingPageActor) {
  const targetExists = await ProductModel.exists({ _id: input.targetProductId });
  if (!targetExists) {
    throw new ValidationError("targetProductId does not exist");
  }

  const created = await LandingPageModel.create(input);
  await recordAuditLog({
    actorId: actor.actorId,
    actorRole: actor.actorRole,
    action: "LANDING_PAGE_CREATED",
    targetType: "landingPage",
    targetId: String(created._id),
    metadata: { slug: created.slug },
    ip: actor.ip ?? null,
  });
  return created.toObject();
}

export async function updateLandingPage(
  id: string,
  input: UpdateLandingPageInput,
  actor: LandingPageActor
) {
  if (input.targetProductId) {
    const targetExists = await ProductModel.exists({ _id: input.targetProductId });
    if (!targetExists) {
      throw new ValidationError("targetProductId does not exist");
    }
  }

  const updated = await LandingPageModel.findByIdAndUpdate(
    id,
    { $set: input },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) {
    throw new NotFoundError("Landing page not found");
  }

  await recordAuditLog({
    actorId: actor.actorId,
    actorRole: actor.actorRole,
    action: "LANDING_PAGE_UPDATED",
    targetType: "landingPage",
    targetId: id,
    metadata: { updatedFields: Object.keys(input) },
    ip: actor.ip ?? null,
  });

  return updated;
}

export async function deleteLandingPage(id: string, actor: LandingPageActor): Promise<void> {
  const deleted = await LandingPageModel.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new NotFoundError("Landing page not found");
  }
  await recordAuditLog({
    actorId: actor.actorId,
    actorRole: actor.actorRole,
    action: "LANDING_PAGE_DELETED",
    targetType: "landingPage",
    targetId: id,
    metadata: { slug: deleted.slug },
    ip: actor.ip ?? null,
  });
}
