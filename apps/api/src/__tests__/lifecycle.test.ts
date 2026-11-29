import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";

vi.mock("../modules/orders/abandonedCheckout.model", () => ({
  AbandonedCheckoutModel: {
    findOne: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
  },
}));

vi.mock("../modules/orders/order.model", () => ({
  OrderModel: {
    findOne: vi.fn(),
    findById: vi.fn(),
    find: vi.fn(),
  },
}));

vi.mock("../modules/catalog/product.model", () => ({
  ProductModel: {
    find: vi.fn(),
    findById: vi.fn(),
  },
}));

vi.mock("../modules/settings/audit.service", () => ({
  recordAuditLog: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../queues/queue.producer", () => ({
  enqueueEmailJob: vi.fn().mockResolvedValue(undefined),
  enqueueLifecycleJob: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../modules/emails/email.service", () => ({
  processEmailJob: vi.fn().mockResolvedValue(undefined),
}));

import { AbandonedCheckoutModel } from "../modules/orders/abandonedCheckout.model";
import { OrderModel } from "../modules/orders/order.model";
import { ProductModel } from "../modules/catalog/product.model";
import { recordAuditLog } from "../modules/settings/audit.service";
import { enqueueEmailJob, enqueueLifecycleJob } from "../queues/queue.producer";
import { processEmailJob } from "../modules/emails/email.service";
import {
  captureAbandonedCheckout,
  notifyProductBuyers,
  processAbandonedCheckoutJob,
  processPostPurchaseCrossSellJob,
} from "../modules/emails/lifecycle.service";

describe("Step 14: Lifecycle Email Flows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("captures abandoned checkout, schedules delayed job, and debounces repeat calls", async () => {
    const prodId = new Types.ObjectId();
    vi.mocked(ProductModel.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          { _id: prodId, title: "UI Kit", price: 900, discountPrice: null },
        ]),
      }),
    } as never);

    // First capture -> not debounced
    vi.mocked(AbandonedCheckoutModel.findOne).mockResolvedValue(null);
    vi.mocked(AbandonedCheckoutModel.create).mockResolvedValue({
      _id: new Types.ObjectId(),
    } as never);

    const first = await captureAbandonedCheckout({
      customerEmail: "lead@example.com",
      customerName: "Lead",
      locale: "en",
      productIds: [prodId.toString()],
    });

    expect(first.debounced).toBe(false);
    expect(enqueueLifecycleJob).toHaveBeenCalledWith(
      "abandoned-checkout-check",
      { abandonedCheckoutId: first.id },
      45 * 60 * 1000
    );

    // Second capture within debounce window -> debounced
    const saveMock = vi.fn().mockResolvedValue(undefined);
    vi.mocked(AbandonedCheckoutModel.findOne).mockResolvedValue({
      _id: new Types.ObjectId(first.id),
      customerName: "Lead",
      locale: "en",
      items: [],
      totalAmount: 900,
      save: saveMock,
    } as never);

    const second = await captureAbandonedCheckout({
      customerEmail: "lead@example.com",
      productIds: [prodId.toString()],
    });

    expect(second.debounced).toBe(true);
    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(enqueueLifecycleJob).toHaveBeenCalledTimes(1);
  });

  it("skips abandoned recovery email when recoveredOrderId is set and sends when unrecovered", async () => {
    vi.mocked(AbandonedCheckoutModel.findById).mockResolvedValue({
      _id: new Types.ObjectId(),
      recoveredOrderId: new Types.ObjectId(),
      reminderSent: false,
    } as never);

    const skipped = await processAbandonedCheckoutJob({ abandonedCheckoutId: "ac1" });
    expect(skipped).toEqual({ sent: false, reason: "already_recovered" });
    expect(processEmailJob).not.toHaveBeenCalled();

    // Unrecovered case
    const saveMock = vi.fn().mockResolvedValue(undefined);
    vi.mocked(AbandonedCheckoutModel.findById).mockResolvedValue({
      _id: new Types.ObjectId(),
      customerEmail: "buyer@example.com",
      customerName: "Buyer",
      locale: "en",
      totalAmount: 900,
      recoveryToken: "rec-tok",
      items: [],
      createdAt: new Date(Date.now() - 3_600_000),
      recoveredOrderId: null,
      reminderSent: false,
      save: saveMock,
    } as never);
    vi.mocked(OrderModel.findOne).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue(null),
      }),
    } as never);

    const sent = await processAbandonedCheckoutJob({ abandonedCheckoutId: "ac2" });
    expect(sent).toEqual({ sent: true });
    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(processEmailJob).toHaveBeenCalledWith(
      expect.objectContaining({
        triggerKey: "abandoned_checkout",
        recipientEmail: "buyer@example.com",
      })
    );
  });

  it("falls back to same-category products when crossSellProductIds is empty", async () => {
    const purchasedId = new Types.ObjectId();
    const recId = new Types.ObjectId();

    vi.mocked(OrderModel.findById).mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        _id: new Types.ObjectId(),
        orderNumber: "ORD-1",
        paymentStatus: "paid",
        customerEmail: "paid@example.com",
        customerName: "Paid User",
        locale: "en",
        items: [{ productId: purchasedId }],
      }),
    } as never);

    // First ProductModel.find -> purchased products (no crossSellProductIds)
    // Second ProductModel.find -> same-category fallback
    vi.mocked(ProductModel.find)
      .mockReturnValueOnce({
        select: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue([
            { _id: purchasedId, crossSellProductIds: [], category: "templates" },
          ]),
        }),
      } as never)
      .mockReturnValueOnce({
        select: vi.fn().mockReturnValue({
          limit: vi.fn().mockReturnValue({
            lean: vi.fn().mockResolvedValue([
              { _id: recId, title: "Bonus Template", slug: "bonus-template", price: 500, discountPrice: null },
            ]),
          }),
        }),
      } as never);

    const res = await processPostPurchaseCrossSellJob({ orderId: "o1" });
    expect(res).toEqual({ sent: true });
    expect(processEmailJob).toHaveBeenCalledWith(
      expect.objectContaining({
        triggerKey: "post_purchase_cross_sell",
        recipientEmail: "paid@example.com",
      })
    );
  });

  it("notifies both direct buyers and parent bundle buyers on product update", async () => {
    const productId = new Types.ObjectId();
    const bundleId = new Types.ObjectId();

    vi.mocked(ProductModel.findById).mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        _id: productId,
        title: "SaaS Kit",
        titleBn: "সাস কিট",
        version: "1.0",
      }),
    } as never);

    vi.mocked(ProductModel.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([{ _id: bundleId }]),
      }),
    } as never);

    vi.mocked(OrderModel.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue([
            { _id: new Types.ObjectId(), customerEmail: "direct@example.com", customerName: "Direct", locale: "en" },
            { _id: new Types.ObjectId(), customerEmail: "bundle@example.com", customerName: "Bundle", locale: "bn" },
            { _id: new Types.ObjectId(), customerEmail: "direct@example.com", customerName: "Direct", locale: "en" },
          ]),
        }),
      }),
    } as never);

    const result = await notifyProductBuyers({
      productId: productId.toString(),
      version: "2.0",
      changelog: "Added dark mode",
      actor: { actorId: "admin1", actorRole: "super_admin" },
    });

    expect(result.notifiedCount).toBe(2);
    expect(enqueueEmailJob).toHaveBeenCalledTimes(2);
    expect(recordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: "PRODUCT_UPDATE_NOTIFIED" })
    );
  });
});
