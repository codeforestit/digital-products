import React from "react";
import { redirect } from "next/navigation";
import type { AdminRole } from "@digital-product/shared";
import { serverFetch } from "@/lib/serverFetch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface DashboardKpis {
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

export default async function AdminDashboardPage() {
  const me = await serverFetch<{ admin: { role: AdminRole } }>("/api/v1/auth/admin/me");
  if (me.success && me.data.admin.role === "staff_verifier") {
    redirect("/admin/orders");
  }

  const kpiRes = await serverFetch<DashboardKpis>("/api/v1/admin/dashboard/kpis");
  const kpis: DashboardKpis = kpiRes.success
    ? kpiRes.data
    : {
        totalProducts: 0,
        totalCustomers: 0,
        totalOrders: 0,
        pendingVerifications: 0,
        completedOrders: 0,
        totalRevenue: 0,
        totalCouponRedemptions: 0,
        emailHealth: { sent: 0, failedOrBounced: 0 },
        capiHealth: { sent: 0, failed: 0 },
      };

  const hasDlqAlerts = kpis.emailHealth.failedOrBounced > 0 || kpis.capiHealth.failed > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Dashboard Overview</h1>
        <div className="flex items-center gap-2">
          <Badge variant={kpis.pendingVerifications > 0 ? "destructive" : "success"}>
            Pending Verifications (SLA &lt;30m): {kpis.pendingVerifications}
          </Badge>
          {hasDlqAlerts && (
            <Badge variant="destructive">
              DLQ / Failure Alerts: {kpis.emailHealth.failedOrBounced + kpis.capiHealth.failed}
            </Badge>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-slate-500">Total Revenue (BDT)</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-extrabold text-emerald-700">৳{kpis.totalRevenue}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-slate-500">Orders (Completed / Total)</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-extrabold text-slate-900">
              {kpis.completedOrders} / {kpis.totalOrders}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-slate-500">Active Products &amp; Coupons</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-extrabold text-slate-900">
              {kpis.totalProducts} <span className="text-sm font-normal text-slate-500">({kpis.totalCouponRedemptions} redemptions)</span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-slate-500">Registered Customers</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-extrabold text-slate-900">{kpis.totalCustomers}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Email Engine Health</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between text-sm">
            <span>Sent: <strong className="text-emerald-700">{kpis.emailHealth.sent}</strong></span>
            <span>Failed / Bounced: <strong className="text-red-600">{kpis.emailHealth.failedOrBounced}</strong></span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Meta CAPI Sync Health</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between text-sm">
            <span>Dispatched: <strong className="text-emerald-700">{kpis.capiHealth.sent}</strong></span>
            <span>Failed: <strong className="text-red-600">{kpis.capiHealth.failed}</strong></span>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
