"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { AdminRole } from "@digital-product/shared";
import {
  Activity,
  BarChart3,
  FileText,
  LayoutDashboard,
  LogOut,
  Mail,
  Megaphone,
  Package,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Tag,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface AdminUser {
  _id: string;
  name: string;
  email: string;
  role: AdminRole;
}

export function AdminShell({
  admin,
  children,
}: {
  admin: AdminUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const isSuperAdmin = admin.role === "super_admin";

  const navItems = isSuperAdmin
    ? [
        { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
        { href: "/admin/orders", label: "Orders & Verify", icon: ShoppingBag },
        { href: "/admin/products", label: "Products & Bundles", icon: Package },
        { href: "/admin/landing-pages", label: "Landing Pages", icon: Megaphone },
        { href: "/admin/coupons", label: "Coupons", icon: Tag },
        { href: "/admin/emails", label: "Email Studio", icon: Mail },
        { href: "/admin/tracking", label: "Tracking & CAPI", icon: Activity },
        { href: "/admin/analytics", label: "ROAS & Analytics", icon: BarChart3 },
        { href: "/admin/staff", label: "Staff", icon: Users },
        { href: "/admin/audit-logs", label: "Audit Logs", icon: FileText },
        { href: "/admin/settings", label: "Settings", icon: Settings },
      ]
    : [{ href: "/admin/orders", label: "Orders & Verify", icon: ShoppingBag }];

  const handleLogout = async () => {
    await fetch("/api/v1/auth/admin/logout", { method: "POST" });
    router.push("/admin/login");
  };

  return (
    <div className="flex min-h-screen bg-slate-100">
      <aside className="flex w-64 shrink-0 flex-col border-r bg-slate-950 text-slate-300">
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
          <span className="font-bold text-white">DigitalGoods Admin</span>
          <Badge variant={isSuperAdmin ? "success" : "secondary"} className="text-[10px]">
            {admin.role === "super_admin" ? "Super" : "Staff"}
          </Badge>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-emerald-600 text-white"
                    : "text-slate-300 hover:bg-slate-900 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4 space-y-3">
          <div className="text-xs">
            <p className="font-semibold text-white">{admin.name}</p>
            <p className="truncate text-slate-400">{admin.email}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleLogout}
            className="w-full justify-start gap-2 border-slate-700 bg-transparent text-slate-200 hover:bg-slate-900 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </Button>
          {!isSuperAdmin && (
            <p className="flex items-center gap-1 text-[11px] text-amber-400">
              <ShieldAlert className="h-3.5 w-3.5" />
              Staff Verifier Mode
            </p>
          )}
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-6 lg:p-8">{children}</main>
    </div>
  );
}
