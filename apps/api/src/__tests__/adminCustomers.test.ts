import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";

vi.mock("../modules/auth/customer.model", () => ({
  CustomerModel: {
    find: vi.fn(),
    countDocuments: vi.fn(),
    findById: vi.fn(),
  },
}));

vi.mock("../modules/orders/order.model", () => ({
  OrderModel: {
    aggregate: vi.fn(),
    find: vi.fn(),
  },
}));

import { CustomerModel } from "../modules/auth/customer.model";
import { OrderModel } from "../modules/orders/order.model";
import {
  getAdminCustomerDetails,
  listAdminCustomers,
} from "../modules/settings/adminCustomers.service";

describe("Admin Customers Directory", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("lists customers with aggregated order stats and excludes passwordHash", async () => {
    const cid = new Types.ObjectId();
    const selectMock = vi.fn().mockReturnValue({
      sort: vi.fn().mockReturnValue({
        skip: vi.fn().mockReturnValue({
          limit: vi.fn().mockReturnValue({
            lean: vi.fn().mockResolvedValue([
              {
                _id: cid,
                email: "alice@example.com",
                name: "Alice",
                phone: "01711000000",
                preferredLocale: "en",
                marketingOptIn: true,
                isSuppressed: false,
                lastLogin: null,
                createdAt: new Date("2026-11-28T00:00:00Z"),
              },
            ]),
          }),
        }),
      }),
    });

    vi.mocked(CustomerModel.find).mockReturnValue({ select: selectMock } as never);
    vi.mocked(CustomerModel.countDocuments).mockResolvedValue(1 as never);
    vi.mocked(OrderModel.aggregate).mockResolvedValue([
      {
        _id: "alice@example.com",
        orderCount: 2,
        paidOrderCount: 1,
        totalSpentBdt: 1800,
      },
    ] as never);

    const res = await listAdminCustomers({ q: "alice", page: 1, limit: 20 });

    expect(selectMock).toHaveBeenCalledWith("-passwordHash");
    expect(res.total).toBe(1);
    expect(res.items[0]).toMatchObject({
      email: "alice@example.com",
      orderCount: 2,
      paidOrderCount: 1,
      totalSpentBdt: 1800,
    });
  });

  it("returns customer details and recent orders", async () => {
    const cid = new Types.ObjectId();
    vi.mocked(CustomerModel.findById).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({
          _id: cid,
          email: "alice@example.com",
          name: "Alice",
          phone: "01711000000",
          preferredLocale: "en",
          marketingOptIn: false,
          isSuppressed: false,
          lastLogin: null,
          createdAt: new Date(),
        }),
      }),
    } as never);

    vi.mocked(OrderModel.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnValue({
          limit: vi.fn().mockReturnValue({
            lean: vi.fn().mockResolvedValue([{ orderNumber: "ORD-1", totalAmount: 1800 }]),
          }),
        }),
      }),
    } as never);

    const res = await getAdminCustomerDetails(cid.toString());
    expect(res.customer.email).toBe("alice@example.com");
    expect(res.orders).toHaveLength(1);
  });
});
