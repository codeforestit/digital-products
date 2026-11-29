import PDFDocument from "pdfkit";
import { Types } from "mongoose";
import { ERROR_CODES, type Locale } from "@digital-product/shared";
import { createPresignedDownloadUrl } from "../../adapters/r2.adapter";
import { CustomerModel } from "../auth/customer.model";
import { CartModel } from "../catalog/cart.model";
import { ProductModel } from "../catalog/product.model";
import { ReviewModel } from "../catalog/review.model";
import { DownloadTokenModel } from "../downloads/downloadToken.model";
import { verifyUnsubscribeToken } from "../emails/template.compiler";
import { OrderModel } from "../orders/order.model";
import {
  AppError,
  ForbiddenError,
  GoneError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from "../../utils/errors";

export async function listCustomerOrders(customerId: string) {
  const orders = await OrderModel.find({ customerId })
    .sort({ createdAt: -1 })
    .select(
      "orderNumber customerName customerEmail customerPhone locale items subtotalAmount couponCode discountAmount totalAmount paymentMode paymentMethod paymentStatus orderStatus rejectionReason expiresAt createdAt updatedAt"
    )
    .lean();

  return { orders };
}

export async function generateOrderReceiptPdf(
  customerId: string,
  orderNumber: string
): Promise<Buffer> {
  const order = await OrderModel.findOne({ orderNumber, customerId }).lean();
  if (!order) {
    throw new NotFoundError("Order not found");
  }

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks: Buffer[] = [];

    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", (err: Error) => reject(err));

    // Header
    doc.fontSize(20).font("Helvetica-Bold").text("Digital Product Store", { align: "left" });
    doc.fontSize(10).font("Helvetica").fillColor("#666666").text("Official Order Receipt");
    doc.moveDown(1.5);

    // Order Metadata
    doc.fillColor("#000000").fontSize(12).font("Helvetica-Bold").text(`Order #${order.orderNumber}`);
    doc.fontSize(10).font("Helvetica");
    doc.text(`Date: ${new Date(order.createdAt).toISOString().slice(0, 10)}`);
    doc.text(`Payment Status: ${order.paymentStatus.toUpperCase()}`);
    doc.text(`Order Status: ${order.orderStatus.toUpperCase()}`);
    doc.text(`Payment Method: ${order.paymentMethod} (${order.paymentMode})`);
    if (order.transactionId) {
      doc.text(`Transaction ID: ${order.transactionId}`);
    }
    doc.moveDown(1);

    // Customer Info
    doc.fontSize(11).font("Helvetica-Bold").text("Billed To:");
    doc.fontSize(10).font("Helvetica");
    doc.text(order.customerName);
    doc.text(order.customerEmail);
    doc.text(order.customerPhone);
    doc.moveDown(1.5);

    // Items Header
    doc.fontSize(11).font("Helvetica-Bold").text("Items", 50, doc.y, { continued: true });
    doc.text("Price (BDT)", { align: "right" });
    doc.moveTo(50, doc.y + 4).lineTo(545, doc.y + 4).stroke("#cccccc");
    doc.moveDown(0.75);

    // Line items
    doc.fontSize(10).font("Helvetica");
    for (const item of order.items) {
      const label = item.isBundle ? `${item.title} [Bundle]` : item.title;
      doc.text(label, 50, doc.y, { width: 380, continued: true });
      doc.text(`BDT ${item.price.toFixed(2)}`, { align: "right" });
      doc.moveDown(0.4);
    }

    doc.moveDown(0.5);
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke("#cccccc");
    doc.moveDown(0.75);

    // Totals
    doc.text(`Subtotal: BDT ${order.subtotalAmount.toFixed(2)}`, { align: "right" });
    if (order.discountAmount > 0) {
      const couponSuffix = order.couponCode ? ` (${order.couponCode})` : "";
      doc.text(`Discount${couponSuffix}: -BDT ${order.discountAmount.toFixed(2)}`, {
        align: "right",
      });
    }
    doc.fontSize(12).font("Helvetica-Bold");
    doc.text(`Total Paid: BDT ${order.totalAmount.toFixed(2)}`, { align: "right" });

    doc.moveDown(2);
    doc
      .fontSize(9)
      .font("Helvetica")
      .fillColor("#888888")
      .text("Thank you for your purchase. Digital downloads are available in your account portal.", {
        align: "center",
      });

    doc.end();
  });
}

export async function listCustomerDownloads(customerId: string) {
  const paidOrders = await OrderModel.find({ customerId, paymentStatus: "paid" })
    .select("_id orderNumber createdAt")
    .lean();

  if (paidOrders.length === 0) {
    return { downloads: [] };
  }

  const orderMap = new Map(
    paidOrders.map((o) => [o._id.toString(), { orderNumber: o.orderNumber, orderDate: o.createdAt }])
  );
  const orderIds = paidOrders.map((o) => o._id);

  const tokens = await DownloadTokenModel.find({ orderId: { $in: orderIds } })
    .populate("productId", "title titleBn slug thumbnailUrl type")
    .sort({ createdAt: -1 })
    .lean();

  const downloads = tokens.map((t) => {
    const orderInfo = orderMap.get(t.orderId.toString());
    const product = t.productId as unknown as {
      _id: Types.ObjectId;
      title: string;
      titleBn: string;
      slug: string;
      thumbnailUrl: string;
      type: string;
    } | null;

    return {
      id: t._id.toString(),
      orderId: t.orderId.toString(),
      orderNumber: orderInfo?.orderNumber ?? "",
      product: product
        ? {
            id: product._id.toString(),
            title: product.title,
            titleBn: product.titleBn,
            slug: product.slug,
            thumbnailUrl: product.thumbnailUrl,
            type: product.type,
          }
        : null,
      expiresAt: t.expiresAt,
      maxDownloads: t.maxDownloads,
      downloadCount: t.downloadCount,
      remainingDownloads: Math.max(0, t.maxDownloads - t.downloadCount),
      isRevoked: t.isRevoked,
      regenerationStatus: t.regenerationStatus,
      createdAt: t.createdAt,
    };
  });

  return { downloads };
}

export async function resolveCustomerDownloadById(customerId: string, tokenId: string) {
  if (!Types.ObjectId.isValid(tokenId)) {
    throw new ValidationError("Invalid download token ID");
  }

  const token = await DownloadTokenModel.findById(tokenId).lean();
  if (!token) {
    throw new NotFoundError("Download link not found");
  }

  const order = await OrderModel.findOne({ _id: token.orderId, customerId })
    .select("paymentStatus")
    .lean();

  if (!order) {
    throw new ForbiddenError(ERROR_CODES.FORBIDDEN_ROLE, "You do not have access to this download");
  }

  if (order.paymentStatus !== "paid") {
    throw new ForbiddenError(ERROR_CODES.FORBIDDEN_ROLE, "Order payment is not verified");
  }

  if (token.isRevoked) {
    throw new GoneError(ERROR_CODES.DOWNLOAD_TOKEN_REVOKED, "Download link has been revoked");
  }

  if (new Date(token.expiresAt).getTime() <= Date.now()) {
    throw new GoneError(ERROR_CODES.DOWNLOAD_TOKEN_EXPIRED, "Download link has expired");
  }

  if (token.downloadCount >= token.maxDownloads) {
    throw new GoneError(ERROR_CODES.DOWNLOAD_LIMIT_REACHED, "Maximum download limit reached");
  }

  const product = await ProductModel.findById(token.productId).select("slug fileKey").lean();
  if (!product || !product.fileKey) {
    throw new ServiceUnavailableError("Digital file is temporarily unavailable");
  }

  const downloadUrl = await createPresignedDownloadUrl(product.fileKey, product.slug);

  const updated = await DownloadTokenModel.findOneAndUpdate(
    {
      _id: token._id,
      isRevoked: false,
      downloadCount: { $lt: token.maxDownloads },
    },
    { $inc: { downloadCount: 1 } },
    { new: true }
  ).lean();

  if (!updated) {
    throw new GoneError(ERROR_CODES.DOWNLOAD_LIMIT_REACHED, "Maximum download limit reached");
  }

  return {
    downloadUrl,
    expiresInSeconds: 300,
    remainingDownloads: Math.max(0, updated.maxDownloads - updated.downloadCount),
  };
}

export async function requestDownloadRegeneration(customerId: string, tokenId: string) {
  if (!Types.ObjectId.isValid(tokenId)) {
    throw new ValidationError("Invalid download token ID");
  }

  const token = await DownloadTokenModel.findById(tokenId);
  if (!token) {
    throw new NotFoundError("Download token not found");
  }

  const order = await OrderModel.findOne({ _id: token.orderId, customerId }).select("_id").lean();
  if (!order) {
    throw new ForbiddenError(
      ERROR_CODES.FORBIDDEN_ROLE,
      "You do not have permission to modify this download token"
    );
  }

  if (token.regenerationStatus === "requested") {
    return { id: token._id.toString(), regenerationStatus: token.regenerationStatus };
  }

  token.regenerationStatus = "requested";
  await token.save();

  return {
    id: token._id.toString(),
    regenerationStatus: token.regenerationStatus,
  };
}

export async function getCustomerCart(customerId: string) {
  const cart = await CartModel.findOne({ customerId }).lean();
  return {
    productIds: cart ? cart.items.map((item) => item.productId.toString()) : [],
  };
}

export async function syncCustomerCart(customerId: string, productIds: string[]) {
  const uniqueIds = Array.from(new Set(productIds)).filter((id) => Types.ObjectId.isValid(id));

  let validObjectIds: Types.ObjectId[] = [];
  if (uniqueIds.length > 0) {
    const activeProducts = await ProductModel.find({
      _id: { $in: uniqueIds },
      isActive: true,
    })
      .select("_id")
      .lean();
    validObjectIds = activeProducts.map((p) => p._id);
  }

  const cart = await CartModel.findOneAndUpdate(
    { customerId },
    {
      $set: {
        items: validObjectIds.map((productId) => ({
          productId,
          addedAt: new Date(),
        })),
      },
    },
    { upsert: true, new: true }
  ).lean();

  return {
    productIds: cart.items.map((item) => item.productId.toString()),
  };
}

export async function submitVerifiedReview(
  customerId: string,
  input: { productId: string; orderId: string; rating: number; comment: string }
) {
  if (!Types.ObjectId.isValid(input.productId) || !Types.ObjectId.isValid(input.orderId)) {
    throw new ValidationError("Invalid product or order ID");
  }

  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    throw new ValidationError("Rating must be an integer between 1 and 5");
  }

  const trimmedComment = input.comment.trim();
  if (trimmedComment.length < 3 || trimmedComment.length > 2000) {
    throw new ValidationError("Comment must be between 3 and 2000 characters");
  }

  const order = await OrderModel.findOne({
    _id: input.orderId,
    customerId,
    paymentStatus: "paid",
  }).lean();

  if (!order) {
    throw new ForbiddenError(
      ERROR_CODES.FORBIDDEN_ROLE,
      "Verified paid order not found for this customer"
    );
  }

  const directMatch = order.items.some((item) => item.productId.toString() === input.productId);
  let bundleMatch = false;

  if (!directMatch) {
    const bundleIds = order.items.filter((i) => i.isBundle).map((i) => i.productId);
    if (bundleIds.length > 0) {
      const bundles = await ProductModel.find({ _id: { $in: bundleIds } })
        .select("bundleProductIds")
        .lean();
      bundleMatch = bundles.some((b) =>
        (b.bundleProductIds ?? []).some((pid) => pid.toString() === input.productId)
      );
    }
  }

  if (!directMatch && !bundleMatch) {
    throw new ForbiddenError(ERROR_CODES.FORBIDDEN_ROLE, "Product was not purchased in this order");
  }

  try {
    const review = await ReviewModel.create({
      productId: input.productId,
      customerId,
      orderId: input.orderId,
      rating: input.rating,
      comment: trimmedComment,
      isApproved: true,
    });

    return {
      review: {
        id: review._id.toString(),
        productId: review.productId.toString(),
        orderId: review.orderId.toString(),
        rating: review.rating,
        comment: review.comment,
        createdAt: review.createdAt,
      },
    };
  } catch (err: unknown) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code: number }).code === 11000
    ) {
      throw new AppError(
        409,
        "DUPLICATE_REVIEW",
        "You have already reviewed this product for this order"
      );
    }
    throw err;
  }
}

export async function getCustomerProfile(customerId: string) {
  const customer = await CustomerModel.findById(customerId).select("-passwordHash").lean();
  if (!customer) {
    throw new NotFoundError("Customer not found");
  }

  return {
    profile: {
      id: customer._id.toString(),
      email: customer.email,
      name: customer.name,
      phone: customer.phone,
      preferredLocale: customer.preferredLocale,
      marketingOptIn: customer.marketingOptIn,
      isSuppressed: customer.isSuppressed,
      lastLogin: customer.lastLogin,
      createdAt: customer.createdAt,
    },
  };
}

export async function updateCustomerProfile(
  customerId: string,
  input: {
    name?: string;
    phone?: string;
    preferredLocale?: Locale;
    marketingOptIn?: boolean;
  }
) {
  const updates: Record<string, unknown> = {};
  if (typeof input.name === "string" && input.name.trim()) {
    updates.name = input.name.trim();
  }
  if (typeof input.phone === "string" && input.phone.trim()) {
    updates.phone = input.phone.trim();
  }
  if (input.preferredLocale === "en" || input.preferredLocale === "bn") {
    updates.preferredLocale = input.preferredLocale;
  }
  if (typeof input.marketingOptIn === "boolean") {
    updates.marketingOptIn = input.marketingOptIn;
  }

  const customer = await CustomerModel.findByIdAndUpdate(
    customerId,
    { $set: updates },
    { new: true }
  )
    .select("-passwordHash")
    .lean();

  if (!customer) {
    throw new NotFoundError("Customer not found");
  }

  return {
    profile: {
      id: customer._id.toString(),
      email: customer.email,
      name: customer.name,
      phone: customer.phone,
      preferredLocale: customer.preferredLocale,
      marketingOptIn: customer.marketingOptIn,
      isSuppressed: customer.isSuppressed,
      lastLogin: customer.lastLogin,
      createdAt: customer.createdAt,
    },
  };
}

export async function unsubscribeByToken(token: string) {
  if (!token) {
    throw new ValidationError("Unsubscribe token is required");
  }

  const email = verifyUnsubscribeToken(token);
  if (!email) {
    throw new ValidationError("Invalid or expired unsubscribe token");
  }

  await CustomerModel.updateOne({ email: email.toLowerCase() }, { $set: { marketingOptIn: false } });

  return {
    email,
    unsubscribed: true,
  };
}
