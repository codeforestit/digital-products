"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BarChart3, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface RoasData {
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

export default function AdminAnalyticsPage() {
  const [days, setDays] = useState(30);
  const [adSpend, setAdSpend] = useState("5000");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<RoasData | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/v1/admin/analytics/roas?days=${days}&adSpend=${Number(adSpend) || 0}`,
        { credentials: "include" }
      );
      if (res.ok) {
        const json = (await res.json()) as { data: RoasData };
        setData(json.data);
      }
    } finally {
      setLoading(false);
    }
  }, [days, adSpend]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-6 w-6 text-emerald-600" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">ROAS & Attribution Analytics</h1>
            <p className="text-sm text-slate-500">
              First-party campaign UTM attribution, coupon ROI, and bundle performance
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            className="rounded-md border bg-white px-3 py-2 text-sm"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-600">Ad Spend (৳):</span>
            <Input
              type="number"
              min={0}
              className="w-28"
              value={adSpend}
              onChange={(e) => setAdSpend(e.target.value)}
            />
          </div>
          <Button size="sm" variant="outline" onClick={loadAnalytics} disabled={loading}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-slate-500">Paid Revenue</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-slate-900">
                  ৳{data.summary.totalRevenueBdt.toLocaleString()}
                </div>
                <p className="text-xs text-slate-500">{data.summary.totalPaidOrders} paid orders</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-slate-500">Blended ROAS</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-emerald-600">
                  {data.summary.blendedRoas !== null ? `${data.summary.blendedRoas}x` : "—"}
                </div>
                <p className="text-xs text-slate-500">
                  Against ৳{data.summary.adSpendBdt.toLocaleString()} spend
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-slate-500">
                  Bundle Sales Revenue
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-slate-900">
                  ৳{data.byProductType.bundle.revenueBdt.toLocaleString()}
                </div>
                <p className="text-xs text-slate-500">
                  {data.byProductType.bundle.units} bundles sold
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-slate-500">
                  Single Product Revenue
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-slate-900">
                  ৳{data.byProductType.single.revenueBdt.toLocaleString()}
                </div>
                <p className="text-xs text-slate-500">
                  {data.byProductType.single.units} single items sold
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Campaign / UTM Attribution</CardTitle>
              </CardHeader>
              <CardContent>
                {data.byCampaign.length === 0 ? (
                  <p className="text-sm text-slate-500">No paid orders in this window.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b text-xs text-slate-500">
                        <tr>
                          <th className="py-2">Source</th>
                          <th className="py-2">Campaign</th>
                          <th className="py-2 text-right">Orders</th>
                          <th className="py-2 text-right">Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.byCampaign.map((row, idx) => (
                          <tr key={idx} className="border-b last:border-0">
                            <td className="py-2 font-medium">{row.utmSource}</td>
                            <td className="py-2 text-slate-600">{row.utmCampaign}</td>
                            <td className="py-2 text-right">{row.orders}</td>
                            <td className="py-2 text-right font-semibold">
                              ৳{row.revenueBdt.toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Coupon Attribution</CardTitle>
              </CardHeader>
              <CardContent>
                {data.byCoupon.length === 0 ? (
                  <p className="text-sm text-slate-500">No coupons redeemed in this window.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b text-xs text-slate-500">
                        <tr>
                          <th className="py-2">Code</th>
                          <th className="py-2 text-right">Orders</th>
                          <th className="py-2 text-right">Discount</th>
                          <th className="py-2 text-right">Net Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.byCoupon.map((row) => (
                          <tr key={row.couponCode} className="border-b last:border-0">
                            <td className="py-2">
                              <Badge variant="secondary">{row.couponCode}</Badge>
                            </td>
                            <td className="py-2 text-right">{row.orders}</td>
                            <td className="py-2 text-right text-amber-700">
                              -৳{row.discountBdt.toLocaleString()}
                            </td>
                            <td className="py-2 text-right font-semibold">
                              ৳{row.netRevenueBdt.toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
