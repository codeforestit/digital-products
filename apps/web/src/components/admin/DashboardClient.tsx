"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";

export interface DashboardKpis {
  totalProducts: number;
  totalCustomers: number;
  totalOrders: number;
  pendingVerifications: number;
  completedOrders: number;
  totalRevenue: number;
  totalCouponRedemptions: number;
  emailHealth: { sent: number; failedOrBounced: number };
  capiHealth: { sent: number; failed: number };
}

export interface FunnelStep {
  eventName: string;
  count: number;
}

export interface RecentOrderItem {
  _id: string;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
  paymentStatus: string;
  createdAt: string;
  items?: Array<{ title: string }>;
}

export interface TopProductItem {
  _id: string;
  title: string;
  slug: string;
  price: number;
  discountPrice: number | null;
  productType: string;
  thumbnailUrl?: string;
}

export interface TopCustomerItem {
  _id: string;
  name: string;
  email: string;
  orderCount: number;
  paidOrderCount: number;
  totalSpentBdt: number;
}

export function DashboardClient({
  adminName,
  kpis,
  funnel,
  recentOrders,
  products,
  customers,
}: {
  adminName: string;
  kpis: DashboardKpis;
  funnel: FunnelStep[];
  recentOrders: RecentOrderItem[];
  products: TopProductItem[];
  customers: TopCustomerItem[];
}) {
  const [period, setPeriod] = useState<"7d" | "30d" | "1y">("7d");

  const paidRate = useMemo(() => {
    if (kpis.totalOrders === 0) return 0;
    return Math.round((kpis.completedOrders / kpis.totalOrders) * 1000) / 10;
  }, [kpis.completedOrders, kpis.totalOrders]);

  const aov = useMemo(() => {
    if (kpis.completedOrders === 0) return 0;
    return Math.round(kpis.totalRevenue / kpis.completedOrders);
  }, [kpis.totalRevenue, kpis.completedOrders]);

  const pendingRate = useMemo(() => {
    if (kpis.totalOrders === 0) return 0;
    return Math.round((kpis.pendingVerifications / kpis.totalOrders) * 1000) / 10;
  }, [kpis.pendingVerifications, kpis.totalOrders]);

  const chartSeries = useMemo(() => {
    const labels = ["PageView", "ViewContent", "AddToCart", "InitiateCheckout", "Purchase"];
    const funnelMap = new Map(funnel.map((f) => [f.eventName, f.count]));
    const scale = period === "7d" ? 1 : period === "30d" ? 1.25 : 1.5;

    const orderVals = labels.map((name, idx) => {
      const val = funnelMap.get(name);
      if (typeof val === "number" && val > 0) return Math.round(val * scale);
      if (name === "Purchase") return kpis.completedOrders;
      if (name === "InitiateCheckout") return kpis.totalOrders;
      return Math.round((kpis.totalOrders + 2) * (5 - idx) * 0.8 * scale);
    });

    const maxVal = Math.max(...orderVals, 10);
    return labels.map((name, idx) => {
      const v1 = orderVals[idx] ?? 0;
      const v2 = Math.round(v1 * 0.72 + (idx % 2 === 0 ? 3 : 1));
      return {
        label: name.replace("InitiateCheckout", "Checkout").replace("ViewContent", "Product View"),
        v1,
        v2,
        x: 45 + idx * 125,
        y1: 165 - Math.round((v1 / maxVal) * 125),
        y2: 165 - Math.round((Math.min(v2, maxVal) / maxVal) * 125),
      };
    });
  }, [funnel, period, kpis.completedOrders, kpis.totalOrders]);

  const path1 = chartSeries.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y1}`).join(" ");
  const path2 = chartSeries.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y2}`).join(" ");
  const peakPoint = chartSeries[Math.min(2, chartSeries.length - 1)];

  const hasAlerts =
    kpis.pendingVerifications > 0 ||
    kpis.emailHealth.failedOrBounced > 0 ||
    kpis.capiHealth.failed > 0;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome Back, {adminName.split(" ")[0]}!
          </h1>
          <p className="text-sm text-slate-500">Here&apos;s what happening with your store today</p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as "7d" | "30d" | "1y")}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 outline-none"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="1y">Previous Year</option>
          </select>
          <Link
            href="/admin/analytics"
            className="inline-flex h-10 items-center rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-4 text-sm font-semibold text-white shadow-sm shadow-indigo-500/20 transition hover:from-indigo-500 hover:to-violet-500"
          >
            View All Time
          </Link>
        </div>
      </div>

      {/* Optional SLA / DLQ Strip */}
      {hasAlerts && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">Attention:</span>
            {kpis.pendingVerifications > 0 && (
              <Badge variant="destructive">
                Pending Verifications: {kpis.pendingVerifications}
              </Badge>
            )}
            {kpis.emailHealth.failedOrBounced + kpis.capiHealth.failed > 0 && (
              <Badge variant="destructive">
                Delivery Alerts: {kpis.emailHealth.failedOrBounced + kpis.capiHealth.failed}
              </Badge>
            )}
          </div>
          <Link href="/admin/orders" className="font-semibold text-slate-900 underline">
            Open Queue →
          </Link>
        </div>
      )}

      {/* Row 1: 5 Pastel KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <div className="rounded-2xl bg-[#FDF3EA] p-5">
          <p className="text-xs font-medium text-slate-600">Ecommerce Revenue</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            ৳{kpis.totalRevenue.toLocaleString()}
          </p>
          <p className="mt-3 text-xs font-medium text-emerald-700">
            ▲ {kpis.completedOrders} <span className="text-slate-500">(Paid orders)</span>
          </p>
        </div>

        <div className="rounded-2xl bg-[#EEF7EE] p-5">
          <p className="text-xs font-medium text-slate-600">Customers</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {kpis.totalCustomers.toLocaleString()}
          </p>
          <p className="mt-3 text-xs font-medium text-emerald-700">
            ▲ Active <span className="text-slate-500">({kpis.totalProducts} products)</span>
          </p>
        </div>

        <div className="rounded-2xl bg-[#EFF4FE] p-5">
          <p className="text-xs font-medium text-slate-600">Paid Order Rate</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{paidRate}%</p>
          <p className="mt-3 text-xs font-medium text-emerald-700">
            ▲ {kpis.completedOrders}/{kpis.totalOrders}{" "}
            <span className="text-slate-500">(Orders)</span>
          </p>
        </div>

        <div className="rounded-2xl bg-[#ECFDF5] p-5">
          <p className="text-xs font-medium text-slate-600">Average Order Value</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">৳{aov.toLocaleString()}</p>
          <p className="mt-3 text-xs font-medium text-emerald-700">
            ▲ {kpis.totalCouponRedemptions} <span className="text-slate-500">(Coupons used)</span>
          </p>
        </div>

        <div className="rounded-2xl bg-[#FDF2F4] p-5">
          <p className="text-xs font-medium text-slate-600">Pending Rate</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{pendingRate}%</p>
          <p className="mt-3 text-xs font-medium text-rose-600">
            ● {kpis.pendingVerifications}{" "}
            <span className="text-slate-500">(Awaiting verify)</span>
          </p>
        </div>
      </div>

      {/* Row 2: Summary Chart (2/3) + Most Selling Products (1/3) */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 rounded-2xl border border-slate-100 bg-white p-4 shadow-xs sm:p-6 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">Summary</h3>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#0F766E]" />
                Funnel Activity
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#84CC16]" />
                Order Growth
              </span>
            </div>
          </div>

          <div className="w-full">
            <svg viewBox="0 0 600 205" className="h-auto w-full">
              {[40, 82, 124, 166].map((y) => (
                <line
                  key={y}
                  x1="30"
                  y1={y}
                  x2="575"
                  y2={y}
                  stroke="#F1F5F9"
                  strokeWidth="1"
                />
              ))}

              {peakPoint && (
                <rect
                  x={peakPoint.x - 18}
                  y="24"
                  width="36"
                  height="142"
                  rx="6"
                  fill="#F1F5F9"
                />
              )}

              <path d={path1} fill="none" stroke="#0F766E" strokeWidth="2.5" />
              <path d={path2} fill="none" stroke="#84CC16" strokeWidth="2.5" />

              {chartSeries.map((pt) => (
                <g key={pt.label}>
                  <circle cx={pt.x} cy={pt.y1} r="4" fill="#0F766E" stroke="#fff" strokeWidth="2" />
                  <text
                    x={pt.x}
                    y="190"
                    textAnchor="middle"
                    className="fill-slate-500 text-[11px]"
                  >
                    {pt.label}
                  </text>
                  <text
                    x={pt.x}
                    y={Math.max(16, pt.y1 - 10)}
                    textAnchor="middle"
                    className="fill-slate-800 text-[11px] font-semibold"
                  >
                    {pt.v1}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </div>

        {/* Most Selling Products */}
        <div className="min-w-0 rounded-2xl border border-slate-100 bg-white p-4 shadow-xs sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">Top Products</h3>
            <Link href="/admin/products" className="text-xs font-semibold text-slate-500 hover:text-slate-900">
              •••
            </Link>
          </div>

          {products.length === 0 ? (
            <p className="text-sm text-slate-500">No products yet.</p>
          ) : (
            <div className="space-y-4">
              {products.slice(0, 4).map((p) => (
                <div key={p._id} className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {p.thumbnailUrl ? (
                      <img
                        src={p.thumbnailUrl}
                        alt={p.title}
                        className="h-10 w-10 shrink-0 rounded-lg border border-slate-100 object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-500">
                        DP
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{p.title}</p>
                      <p className="truncate font-mono text-[11px] text-slate-400">/{p.slug}</p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    ৳{(p.discountPrice ?? p.price).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Row 3: Recent Orders (2/3) + Top Customers (1/3) */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 rounded-2xl border border-slate-100 bg-white p-4 shadow-xs sm:p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">Recent Orders</h3>
            <Link
              href="/admin/orders"
              className="shrink-0 rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-sky-600 hover:bg-slate-50"
            >
              View All
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <p className="text-sm text-slate-500">No recent orders.</p>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="space-y-3 sm:hidden">
                {recentOrders.slice(0, 5).map((o) => (
                  <div
                    key={o._id}
                    className="rounded-xl border border-slate-100 bg-slate-50/50 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 truncate text-sm font-semibold text-slate-900">
                        {o.items?.[0]?.title || "Digital Product"}
                      </p>
                      <Badge
                        variant={
                          o.paymentStatus === "paid"
                            ? "success"
                            : o.paymentStatus === "failed"
                              ? "destructive"
                              : "secondary"
                        }
                        className="shrink-0 rounded-full text-[11px]"
                      >
                        {o.paymentStatus}
                      </Badge>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-sky-600">{o.customerName}</span>
                      <span className="shrink-0 font-bold text-slate-900">৳{o.totalAmount}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="truncate font-mono">#{o.orderNumber}</span>
                      <span className="shrink-0">{new Date(o.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table View */}
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[580px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs text-slate-400">
                      <th className="pb-2.5 pr-3 font-medium">Product</th>
                      <th className="pb-2.5 pr-3 font-medium">Customer</th>
                      <th className="pb-2.5 pr-3 font-medium">Order ID</th>
                      <th className="pb-2.5 pr-3 font-medium">Date</th>
                      <th className="pb-2.5 pr-3 font-medium">Amount</th>
                      <th className="pb-2.5 text-right font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recentOrders.slice(0, 5).map((o) => (
                      <tr key={o._id} className="hover:bg-slate-50/60">
                        <td className="max-w-[180px] truncate py-3 pr-3 font-medium text-slate-900">
                          {o.items?.[0]?.title || "Digital Product"}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-3 text-sky-600">
                          {o.customerName}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-3 font-mono text-xs text-slate-600">
                          #{o.orderNumber}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-3 text-xs text-slate-500">
                          {new Date(o.createdAt).toLocaleDateString()}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-3 font-semibold text-slate-900">
                          ৳{o.totalAmount}
                        </td>
                        <td className="whitespace-nowrap py-3 text-right">
                          <Badge
                            variant={
                              o.paymentStatus === "paid"
                                ? "success"
                                : o.paymentStatus === "failed"
                                  ? "destructive"
                                  : "secondary"
                            }
                            className="rounded-full text-[11px]"
                          >
                            {o.paymentStatus}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Top Customers */}
        <div className="min-w-0 rounded-2xl border border-slate-100 bg-white p-4 shadow-xs sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">Top Customers</h3>
            <Link href="/admin/customers" className="text-xs font-semibold text-slate-500 hover:text-slate-900">
              •••
            </Link>
          </div>

          {customers.length === 0 ? (
            <p className="text-sm text-slate-500">No registered customers yet.</p>
          ) : (
            <div className="space-y-4">
              {customers.slice(0, 4).map((c) => (
                <div key={c._id} className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                      {c.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{c.name}</p>
                      <p className="text-xs text-slate-500">
                        {c.paidOrderCount} Paid / {c.orderCount} Orders
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/admin/customers"
                    className="shrink-0 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700 transition hover:bg-sky-600 hover:text-white"
                  >
                    View
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
