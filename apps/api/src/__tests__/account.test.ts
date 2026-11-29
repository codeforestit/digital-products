import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";

// Mock Mongoose models & adapters before importing services
vi.mock("../modules/orders/order.model", () => ({
  OrderModel: {
    updateMany: vi.fn(),
    findOne: vi.fn(),
    find: vi.fn(),
  },
}));

vi.mock("../modules/auth/customer.model", () => ({
  CustomerModel: {
    findOne: vi.fn(),
    findById: vi.fn(),
    findByIdAndUpdate: vi.fn(),
    updateOne: vi.fn(),
    create: vi.fn(),
  },
}));

vi.mock("../modules/auth/session.model", () => ({
  SessionModel: {
    create: vi.fn(),
    findOne: vi.fn(),
    updateOne: vi.fn(),
    updateMany: vi.fn(),
  },
}));

vi.mock("../modules/auth/authToken.model", () => ({
  AuthTokenModel: {
    findOne: vi.fn(),
    create: vi.fn(),
  },
}));

vi.mock("../modules/downloads/downloadToken.model", () => ({
  DownloadTokenModel: {
    findById: vi.fn(),
    find: vi.fn(),
    findOneAndUpdate: vi.fn(),
  },
}));

vi.mock("../modules/catalog/product.model", () => ({
  ProductModel: {
    find: vi.fn(),
    findById: vi.fn(),
  },
}));

vi.mock("../modules/catalog/review.model", () => ({
  ReviewModel: {
    create: vi.fn(),
  },
}));

vi.mock("../modules/catalog/cart.model", () => ({
  CartModel: {
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
  },
}));

vi.mock("../modules/emails/template.compiler", () => ({
  verifyUnsubscribeToken: vi.fn(),
  signUnsubscribeToken: vi.fn(),
}));

vi.mock("../queues/queue.producer", () => ({
  enqueueEmailJob: vi.fn().mockResolvedValue(undefined),
}));

import { OrderModel } from "../modules/orders/order.model";
import { CustomerModel } from "../modules/auth/customer.model";
import { SessionModel } from "../modules/auth/session.model";
import { DownloadTokenModel } from "../modules/downloads/downloadToken.model";
import { ReviewModel } from "../modules/catalog/review.model";
import { verifyUnsubscribeToken } from "../modules/emails/template.compiler";
import {
  linkGuestOrdersToCustomer,
  verifyCustomerMagicLink,
} from "../modules/auth/customerAuth.service";
import {
  generateOrderReceiptPdf,
  requestDownloadRegeneration,
  submitVerifiedReview,
  unsubscribeByToken,
} from "../modules/account/account.service";

describe("Customer Auth & Account Portal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("auto-links guest orders matching verified customer email", async () => {
    const customerId = new Types.ObjectId();
    vi.mocked(OrderModel.updateMany).mockResolvedValue({ modifiedCount: 2 } as never);

    const linked = await linkGuestOrdersToCustomer(customerId, "Buyer@Example.com");

    expect(linked).toBe(2);
    expect(OrderModel.updateMany).toHaveBeenCalledWith(
      { customerEmail: "buyer@example.com", customerId: null },
      { $set: { customerId } }
    );
  });

  it("verifies magic link, creates customer if new, and links guest orders", async () => {
    const { AuthTokenModel } = await import("../modules/auth/authToken.model");
    const customerId = new Types.ObjectId();
    const mockCustomer = {
      _id: customerId,
      email: "magic@example.com",
      name: "magic",
      phone: "01700000000",
      preferredLocale: "en",
      marketingOptIn: false,
      lastLogin: null,
      save: vi.fn().mockResolvedValue(undefined),
    };

    const mockAuthToken = {
      email: "magic@example.com",
      usedAt: null,
      save: vi.fn().mockResolvedValue(undefined),
    };

    vi.mocked(AuthTokenModel.findOne).mockResolvedValue(mockAuthToken as never);
    vi.mocked(CustomerModel.findOne).mockResolvedValue(mockCustomer as never);
    vi.mocked(OrderModel.updateMany).mockResolvedValue({ modifiedCount: 1 } as never);
    vi.mocked(SessionModel.create).mockResolvedValue({} as never);

    const result = await verifyCustomerMagicLink("raw-magic-token", {
      ip: "127.0.0.1",
      userAgent: "Vitest",
    });

    expect(result.customer.email).toBe("magic@example.com");
    expect(result.accessToken).toBeTruthy();
    expect(result.refreshToken).toBeTruthy();
    expect(OrderModel.updateMany).toHaveBeenCalledTimes(1);
    expect(SessionModel.create).toHaveBeenCalledTimes(1);
  });

  it("generates a valid PDF receipt buffer starting with %PDF", async () => {
    const customerId = new Types.ObjectId().toString();
    vi.mocked(OrderModel.findOne).mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        orderNumber: "ORD-20261127-1234",
        customerName: "Ayesha Rahman",
        customerEmail: "ayesha@example.com",
        customerPhone: "01711223344",
        paymentStatus: "paid",
        orderStatus: "completed",
        paymentMethod: "bkash",
        paymentMode: "manual",
        transactionId: "TRX998877",
        items: [
          {
            title: "Next.js SaaS Starter",
            price: 1500,
            originalPrice: 1500,
            isDiscounted: false,
            isBundle: false,
          },
        ],
        subtotalAmount: 1500,
        discountAmount: 0,
        couponCode: null,
        totalAmount: 1500,
        createdAt: new Date("2026-11-27T10:00:00Z"),
      }),
    } as never);

    const pdf = await generateOrderReceiptPdf(customerId, "ORD-20261127-1234");

    expect(Buffer.isBuffer(pdf)).toBe(true);
    expect(pdf.subarray(0, 4).toString("utf8")).toBe("%PDF");
    expect(pdf.length).toBeGreaterThan(500);
  });

  it("enforces ownership when requesting download regeneration", async () => {
    const tokenId = new Types.ObjectId().toString();
    const orderId = new Types.ObjectId();
    const customerId = new Types.ObjectId().toString();

    vi.mocked(DownloadTokenModel.findById).mockResolvedValue({
      _id: tokenId,
      orderId,
      regenerationStatus: "none",
      save: vi.fn(),
    } as never);
    vi.mocked(OrderModel.findOne).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue(null),
      }),
    } as never);

    await expect(requestDownloadRegeneration(customerId, tokenId)).rejects.toThrow(
      "You do not have permission to modify this download token"
    );
  });

  it("requires verified paid purchase before submitting a review", async () => {
    const customerId = new Types.ObjectId().toString();
    const productId = new Types.ObjectId().toString();
    const orderId = new Types.ObjectId().toString();

    vi.mocked(OrderModel.findOne).mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    } as never);

    await expect(
      submitVerifiedReview(customerId, {
        productId,
        orderId,
        rating: 5,
        comment: "Great digital product!",
      })
    ).rejects.toThrow("Verified paid order not found for this customer");

    // Now test happy path
    vi.mocked(OrderModel.findOne).mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        _id: orderId,
        customerId,
        paymentStatus: "paid",
        items: [{ productId: new Types.ObjectId(productId), isBundle: false }],
      }),
    } as never);
    vi.mocked(ReviewModel.create).mockResolvedValue({
      _id: new Types.ObjectId(),
      productId: new Types.ObjectId(productId),
      orderId: new Types.ObjectId(orderId),
      rating: 5,
      comment: "Great digital product!",
      createdAt: new Date(),
    } as never);

    const res = await submitVerifiedReview(customerId, {
      productId,
      orderId,
      rating: 5,
      comment: "Great digital product!",
    });
    expect(res.review.rating).toBe(5);
  });

  it("unsubscribes customer via HMAC-signed token", async () => {
    vi.mocked(verifyUnsubscribeToken).mockReturnValue("buyer@example.com");
    vi.mocked(CustomerModel.updateOne).mockResolvedValue({ modifiedCount: 1 } as never);

    const result = await unsubscribeByToken("signed-token");

    expect(result).toEqual({ email: "buyer@example.com", unsubscribed: true });
    expect(CustomerModel.updateOne).toHaveBeenCalledWith(
      { email: "buyer@example.com" },
      { $set: { marketingOptIn: false } }
    );
  });
});
