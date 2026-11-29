import type { ClientSession } from "mongoose";
import {
  BD_PHONE_REGEX,
  ERROR_CODES,
  normalizeBdPhone,
  type AdminRole,
  type CouponValidationResultDTO,
  type CreateCouponInput,
  type UpdateCouponInput,
  type ValidateCouponInput,
} from "@digital-product/shared";
import { CouponModel, type ICoupon } from "./coupon.model";
import { ProductModel } from "../catalog/product.model";
import { OrderModel } from "../orders/order.model";
import { AppError, ConflictError, NotFoundError, ValidationError } from "../../utils/errors";
import { recordAuditLog } from "../settings/audit.service";

export interface CouponActor {
  actorId: string;
  actorRole: AdminRole;
  ip?: string | null;
}

export interface ProductSnapshotForCoupon {
  _id: string;
  price: number;
  discountPrice?: number | null;
  productType: "single" | "bundle";
  category: string;
}

export function calculateCouponDiscount(
  coupon: Pick<
    ICoupon,
    | "code"
    | "discountType"
    | "discountValue"
    | "maxDiscountAmount"
    | "minOrderAmount"
    | "applicableProductIds"
    | "applicableCategories"
  >,
  cartProducts: ProductSnapshotForCoupon[]
): CouponValidationResultDTO {
  let fullCartSubtotal = 0;
  let regularEligibleSubtotal = 0;

  const allowedIds = new Set(coupon.applicableProductIds.map((id) => String(id)));
  const allowedCats = new Set(coupon.applicableCategories);

  for (const item of cartProducts) {
    const effectivePrice =
      item.discountPrice != null && item.discountPrice < item.price
        ? item.discountPrice
        : item.price;
    fullCartSubtotal += effectivePrice;

    // No-Stacking Rule (FR-B2): exclude bundles and already-discounted products
    const isRegularSingle = item.productType === "single" && item.discountPrice == null;
    if (!isRegularSingle) {
      continue;
    }

    if (allowedIds.size > 0 && !allowedIds.has(String(item._id))) {
      continue;
    }

    if (allowedCats.size > 0 && !allowedCats.has(item.category)) {
      continue;
    }

    regularEligibleSubtotal += item.price;
  }

  if (regularEligibleSubtotal <= 0) {
    throw new AppError(
      400,
      ERROR_CODES.COUPON_NOT_APPLICABLE,
      "Coupon cannot be applied to discounted products, bundles, or ineligible items"
    );
  }

  if (regularEligibleSubtotal < coupon.minOrderAmount) {
    throw new AppError(
      400,
      ERROR_CODES.COUPON_MIN_AMOUNT_NOT_MET,
      `Minimum eligible regular-priced order amount is ৳${coupon.minOrderAmount}`
    );
  }

  let rawDiscount = 0;
  if (coupon.discountType === "percentage") {
    rawDiscount = Math.round((regularEligibleSubtotal * coupon.discountValue) / 100);
    if (coupon.maxDiscountAmount != null) {
      rawDiscount = Math.min(rawDiscount, coupon.maxDiscountAmount);
    }
  } else {
    rawDiscount = coupon.discountValue;
  }

  const discountAmount = Math.min(rawDiscount, regularEligibleSubtotal);
  const finalTotalAmount = Math.max(0, fullCartSubtotal - discountAmount);

  return {
    isValid: true,
    code: coupon.code,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    regularEligibleSubtotal,
    discountAmount,
    finalTotalAmount,
  };
}

export async function validateCoupon(
  input: ValidateCouponInput
): Promise<CouponValidationResultDTO> {
  const coupon = await CouponModel.findOne({ code: input.code }).lean<ICoupon>();
  if (!coupon || !coupon.isActive) {
    throw new AppError(400, ERROR_CODES.COUPON_INVALID, "Invalid or inactive coupon code");
  }

  const now = new Date();
  if (now < new Date(coupon.startDate) || now > new Date(coupon.expiresAt)) {
    throw new AppError(400, ERROR_CODES.COUPON_EXPIRED, "Coupon is expired or not yet active");
  }

  if (coupon.usageLimitTotal != null && coupon.usedCount >= coupon.usageLimitTotal) {
    throw new ConflictError(ERROR_CODES.COUPON_LIMIT_REACHED, "Coupon global usage limit reached");
  }

  const contactOr: Array<Record<string, unknown>> = [];
  if (input.customerEmail) {
    contactOr.push({ customerEmail: input.customerEmail.toLowerCase() });
  }
  if (input.customerPhone && BD_PHONE_REGEX.test(input.customerPhone)) {
    contactOr.push({ customerPhone: normalizeBdPhone(input.customerPhone) });
  }

  if (contactOr.length > 0) {
    const userRedemptions = await OrderModel.countDocuments({
      couponCode: coupon.code,
      orderStatus: { $ne: "cancelled" },
      paymentStatus: { $ne: "failed" },
      $or: contactOr,
    });
    if (userRedemptions >= coupon.usageLimitPerUser) {
      throw new ConflictError(
        ERROR_CODES.COUPON_LIMIT_REACHED,
        "You have already reached the usage limit for this coupon"
      );
    }
  }

  const requestedIds = input.items.map((i) => i.productId);
  const uniqueIds = [...new Set(requestedIds)];
  const dbProducts = await ProductModel.find({ _id: { $in: uniqueIds }, isActive: true })
    .select("_id price discountPrice productType category")
    .lean();

  const productMap = new Map(dbProducts.map((p) => [String(p._id), p]));
  const cartProducts: ProductSnapshotForCoupon[] = [];

  for (const item of input.items) {
    const prod = productMap.get(item.productId);
    if (!prod) {
      throw new NotFoundError(`Product ${item.productId} not found or inactive`);
    }
    cartProducts.push({
      _id: String(prod._id),
      price: prod.price,
      discountPrice: prod.discountPrice,
      productType: prod.productType,
      category: prod.category,
    });
  }

  return calculateCouponDiscount(coupon, cartProducts);
}

export async function reserveCouponInTx(code: string, session: ClientSession): Promise<void> {
  const now = new Date();
  const updated = await CouponModel.findOneAndUpdate(
    {
      code,
      isActive: true,
      startDate: { $lte: now },
      expiresAt: { $gte: now },
      $or: [{ usageLimitTotal: null }, { $expr: { $lt: ["$usedCount", "$usageLimitTotal"] } }],
    },
    { $inc: { usedCount: 1 } },
    { new: true, session }
  );

  if (!updated) {
    throw new ConflictError(ERROR_CODES.COUPON_LIMIT_REACHED, "Coupon limit reached or expired");
  }
}

export async function releaseCouponInTx(code: string, session: ClientSession): Promise<void> {
  await CouponModel.updateOne(
    { code, usedCount: { $gt: 0 } },
    { $inc: { usedCount: -1 } },
    { session }
  );
}

export async function listAdminCoupons(query: {
  page?: number;
  limit?: number;
  q?: string;
  isActive?: boolean;
}) {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(50, Math.max(1, query.limit ?? 20));
  const filter: Record<string, unknown> = {};

  if (typeof query.isActive === "boolean") filter.isActive = query.isActive;
  if (query.q) filter.code = { $regex: query.q, $options: "i" };

  const [items, total] = await Promise.all([
    CouponModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    CouponModel.countDocuments(filter),
  ]);

  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function createCoupon(input: CreateCouponInput, actor: CouponActor) {
  const created = await CouponModel.create(input);

  await recordAuditLog({
    actorId: actor.actorId,
    actorRole: actor.actorRole,
    action: "COUPON_CREATED",
    targetType: "coupon",
    targetId: String(created._id),
    metadata: { code: created.code, discountType: created.discountType },
    ip: actor.ip ?? null,
  });

  return created.toObject();
}

export async function updateCoupon(id: string, input: UpdateCouponInput, actor: CouponActor) {
  const existing = await CouponModel.findById(id).lean<ICoupon>();
  if (!existing) {
    throw new NotFoundError("Coupon not found");
  }

  const nextType = input.discountType ?? existing.discountType;
  const nextVal = input.discountValue ?? existing.discountValue;
  if (nextType === "percentage" && (nextVal < 1 || nextVal > 100)) {
    throw new ValidationError("Percentage discount must be between 1 and 100");
  }

  const nextStart = input.startDate ?? existing.startDate;
  const nextEnd = input.expiresAt ?? existing.expiresAt;
  if (new Date(nextEnd).getTime() <= new Date(nextStart).getTime()) {
    throw new ValidationError("Expiration date must be strictly after start date");
  }

  const updated = await CouponModel.findByIdAndUpdate(
    id,
    { $set: input },
    { new: true, runValidators: true }
  ).lean();

  await recordAuditLog({
    actorId: actor.actorId,
    actorRole: actor.actorRole,
    action: "COUPON_UPDATED",
    targetType: "coupon",
    targetId: id,
    metadata: { updatedFields: Object.keys(input) },
    ip: actor.ip ?? null,
  });

  return updated;
}

export async function deleteCoupon(id: string, actor: CouponActor): Promise<void> {
  const deleted = await CouponModel.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new NotFoundError("Coupon not found");
  }

  await recordAuditLog({
    actorId: actor.actorId,
    actorRole: actor.actorRole,
    action: "COUPON_DELETED",
    targetType: "coupon",
    targetId: id,
    metadata: { code: deleted.code },
    ip: actor.ip ?? null,
  });
}
