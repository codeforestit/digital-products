import { Types } from "mongoose";
import { CustomerModel } from "../auth/customer.model";
import { OrderModel } from "../orders/order.model";
import { NotFoundError, ValidationError } from "../../utils/errors";

export async function listAdminCustomers(query: {
  q?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(50, Math.max(1, query.limit ?? 20));
  const filter: Record<string, unknown> = {};

  if (query.q && query.q.trim()) {
    const q = query.q.trim();
    filter.$or = [
      { name: { $regex: q, $options: "i" } },
      { email: { $regex: q, $options: "i" } },
      { phone: { $regex: q, $options: "i" } },
    ];
  }

  const [customers, total] = await Promise.all([
    CustomerModel.find(filter)
      .select("-passwordHash")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    CustomerModel.countDocuments(filter),
  ]);

  const emails = customers.map((c) => c.email.toLowerCase());
  const orderStats =
    emails.length > 0
      ? await OrderModel.aggregate<{
          _id: string;
          orderCount: number;
          paidOrderCount: number;
          totalSpentBdt: number;
        }>([
          { $match: { customerEmail: { $in: emails } } },
          {
            $group: {
              _id: "$customerEmail",
              orderCount: { $sum: 1 },
              paidOrderCount: {
                $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, 1, 0] },
              },
              totalSpentBdt: {
                $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$totalAmount", 0] },
              },
            },
          },
        ])
      : [];

  const statsMap = new Map(orderStats.map((s) => [s._id.toLowerCase(), s]));

  const items = customers.map((c) => {
    const stats = statsMap.get(c.email.toLowerCase());
    return {
      _id: String(c._id),
      email: c.email,
      name: c.name,
      phone: c.phone,
      preferredLocale: c.preferredLocale,
      marketingOptIn: c.marketingOptIn,
      isSuppressed: c.isSuppressed,
      lastLogin: c.lastLogin,
      createdAt: c.createdAt,
      orderCount: stats?.orderCount ?? 0,
      paidOrderCount: stats?.paidOrderCount ?? 0,
      totalSpentBdt: stats?.totalSpentBdt ?? 0,
    };
  });

  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function getAdminCustomerDetails(customerId: string) {
  if (!Types.ObjectId.isValid(customerId)) {
    throw new ValidationError("Invalid customer ID");
  }

  const customer = await CustomerModel.findById(customerId).select("-passwordHash").lean();
  if (!customer) {
    throw new NotFoundError("Customer not found");
  }

  const orders = await OrderModel.find({
    $or: [{ customerId: customer._id }, { customerEmail: customer.email.toLowerCase() }],
  })
    .select(
      "orderNumber totalAmount paymentMethod paymentStatus orderStatus couponCode discountAmount createdAt items"
    )
    .sort({ createdAt: -1 })
    .limit(25)
    .lean();

  return {
    customer: {
      _id: String(customer._id),
      email: customer.email,
      name: customer.name,
      phone: customer.phone,
      preferredLocale: customer.preferredLocale,
      marketingOptIn: customer.marketingOptIn,
      isSuppressed: customer.isSuppressed,
      lastLogin: customer.lastLogin,
      createdAt: customer.createdAt,
    },
    orders,
  };
}
