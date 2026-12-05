import React from "react";
import { redirect } from "next/navigation";
import type { AdminRole } from "@digital-product/shared";
import { serverFetch } from "@/lib/serverFetch";
import {
  DashboardClient,
  type DashboardKpis,
  type FunnelStep,
  type RecentOrderItem,
  type TopCustomerItem,
  type TopProductItem,
} from "@/components/admin/DashboardClient";

export default async function AdminDashboardPage() {
  const me = await serverFetch<{ admin: { name: string; role: AdminRole } }>(
    "/api/v1/auth/admin/me"
  );
  if (me.success && me.data.admin.role === "staff_verifier") {
    redirect("/admin/orders");
  }

  const adminName = me.success && me.data.admin.name ? me.data.admin.name : "Admin";

  const [kpiRes, funnelRes, ordersRes, productsRes, customersRes] = await Promise.all([
    serverFetch<DashboardKpis>("/api/v1/admin/dashboard/kpis").catch(() => ({
      success: false as const,
      data: null,
    })),
    serverFetch<{ funnel: FunnelStep[] }>("/api/v1/admin/tracking/funnel").catch(() => ({
      success: false as const,
      data: null,
    })),
    serverFetch<{ items: RecentOrderItem[] }>("/api/v1/admin/orders?limit=5").catch(() => ({
      success: false as const,
      data: null,
    })),
    serverFetch<{ items: TopProductItem[] }>("/api/v1/admin/products?limit=4").catch(() => ({
      success: false as const,
      data: null,
    })),
    serverFetch<{ items: TopCustomerItem[] }>("/api/v1/admin/customers?limit=4").catch(() => ({
      success: false as const,
      data: null,
    })),
  ]);

  const kpis: DashboardKpis =
    kpiRes.success && kpiRes.data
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

  const funnel = funnelRes.success && funnelRes.data ? funnelRes.data.funnel ?? [] : [];
  const recentOrders = ordersRes.success && ordersRes.data ? ordersRes.data.items ?? [] : [];
  const products = productsRes.success && productsRes.data ? productsRes.data.items ?? [] : [];
  const customers = customersRes.success && customersRes.data ? customersRes.data.items ?? [] : [];

  return (
    <DashboardClient
      adminName={adminName}
      kpis={kpis}
      funnel={funnel}
      recentOrders={recentOrders}
      products={products}
      customers={customers}
    />
  );
}
