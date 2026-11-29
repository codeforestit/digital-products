import { OrderModel } from "../orders/order.model";
import { TrackingEventModel } from "../tracking/trackingEvent.model";

export interface RoasAttributionResult {
  summary: {
    totalPaidOrders: number;
    totalRevenueBdt: number;
    totalDiscountBdt: number;
    adSpendBdt: number;
    blendedRoas: number | null;
  };
  byCampaign: Array<{
    utmSource: string;
    utmCampaign: string;
    orders: number;
    revenueBdt: number;
  }>;
  byCoupon: Array<{
    couponCode: string;
    orders: number;
    grossRevenueBdt: number;
    discountBdt: number;
    netRevenueBdt: number;
  }>;
  byProductType: {
    bundle: { units: number; revenueBdt: number };
    single: { units: number; revenueBdt: number };
  };
}

export async function getRoasAttributionAnalytics(params: {
  days?: number;
  adSpendBdt?: number;
}): Promise<RoasAttributionResult> {
  const days = Math.min(365, Math.max(1, params.days ?? 30));
  const adSpendBdt = Math.max(0, params.adSpendBdt ?? 0);
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const paidOrders = await OrderModel.find({
    paymentStatus: "paid",
    createdAt: { $gte: since },
  })
    .select("orderNumber subtotalAmount discountAmount totalAmount couponCode items trackingMeta")
    .lean();

  const totalRevenueBdt = paidOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const totalDiscountBdt = paidOrders.reduce((sum, o) => sum + o.discountAmount, 0);

  // Coupon breakdown
  const couponMap = new Map<
    string,
    { orders: number; grossRevenueBdt: number; discountBdt: number; netRevenueBdt: number }
  >();

  // Bundle vs Single breakdown
  const byProductType = {
    bundle: { units: 0, revenueBdt: 0 },
    single: { units: 0, revenueBdt: 0 },
  };

  for (const order of paidOrders) {
    if (order.couponCode) {
      const existing = couponMap.get(order.couponCode) ?? {
        orders: 0,
        grossRevenueBdt: 0,
        discountBdt: 0,
        netRevenueBdt: 0,
      };
      existing.orders += 1;
      existing.grossRevenueBdt += order.subtotalAmount;
      existing.discountBdt += order.discountAmount;
      existing.netRevenueBdt += order.totalAmount;
      couponMap.set(order.couponCode, existing);
    }

    for (const item of order.items) {
      if (item.isBundle) {
        byProductType.bundle.units += 1;
        byProductType.bundle.revenueBdt += item.price;
      } else {
        byProductType.single.units += 1;
        byProductType.single.revenueBdt += item.price;
      }
    }
  }

  // Campaign UTM attribution via TrackingEventModel Purchase / InitiateCheckout sessions
  const sessionIds = Array.from(
    new Set(
      paidOrders
        .map((o) => o.trackingMeta?.sessionId)
        .filter((s): s is string => typeof s === "string" && s.length > 0)
    )
  );

  const utmEvents =
    sessionIds.length > 0
      ? await TrackingEventModel.find({
          sessionId: { $in: sessionIds },
          utmParams: { $ne: null },
        })
          .select("sessionId utmParams")
          .sort({ createdAt: 1 })
          .lean()
      : [];

  const sessionUtmMap = new Map<string, { utmSource: string; utmCampaign: string }>();
  for (const ev of utmEvents) {
    if (!sessionUtmMap.has(ev.sessionId) && ev.utmParams) {
      sessionUtmMap.set(ev.sessionId, {
        utmSource: ev.utmParams.source || "(direct)",
        utmCampaign: ev.utmParams.campaign || "(none)",
      });
    }
  }

  const campaignMap = new Map<
    string,
    { utmSource: string; utmCampaign: string; orders: number; revenueBdt: number }
  >();
  for (const order of paidOrders) {
    const sid = order.trackingMeta?.sessionId;
    const utm = (sid && sessionUtmMap.get(sid)) || {
      utmSource: "(direct)",
      utmCampaign: "(none)",
    };
    const key = `${utm.utmSource}::${utm.utmCampaign}`;
    const existing = campaignMap.get(key) ?? {
      utmSource: utm.utmSource,
      utmCampaign: utm.utmCampaign,
      orders: 0,
      revenueBdt: 0,
    };
    existing.orders += 1;
    existing.revenueBdt += order.totalAmount;
    campaignMap.set(key, existing);
  }

  return {
    summary: {
      totalPaidOrders: paidOrders.length,
      totalRevenueBdt,
      totalDiscountBdt,
      adSpendBdt,
      blendedRoas: adSpendBdt > 0 ? Math.round((totalRevenueBdt / adSpendBdt) * 100) / 100 : null,
    },
    byCampaign: Array.from(campaignMap.values()).sort((a, b) => b.revenueBdt - a.revenueBdt),
    byCoupon: Array.from(couponMap.entries())
      .map(([couponCode, stats]) => ({ couponCode, ...stats }))
      .sort((a, b) => b.netRevenueBdt - a.netRevenueBdt),
    byProductType,
  };
}
