"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { AdminRole } from "@digital-product/shared";
import { useToast } from "@/components/ui/toast";
import {
  Activity,
  BarChart3,
  Bell,
  ExternalLink,
  FileText,
  LayoutGrid,
  LogOut,
  Mail,
  Maximize2,
  Megaphone,
  Menu,
  Package,
  Search,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Tag,
  UserCheck,
  Users,
  X,
} from "lucide-react";

interface AdminUser {
  _id: string;
  name: string;
  email: string;
  role: AdminRole;
  avatarUrl?: string | null;
  designation?: string | null;
}

interface PendingOrderNotif {
  _id: string;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
  paymentMethod: string;
  createdAt: string;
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
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  const [pendingOrders, setPendingOrders] = useState<PendingOrderNotif[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);
  const seenOrderIdsRef = useRef<Set<string>>(new Set());
  const initializedNotifRef = useRef(false);

  const pollPendingOrders = useCallback(async () => {
    try {
      const res = await fetch(
        "/api/v1/admin/orders?paymentStatus=pending_verification&limit=8",
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const json = (await res.json()) as {
        success: boolean;
        data?: { items: PendingOrderNotif[]; total: number };
      };
      if (!json.success || !json.data) return;

      const items = json.data.items ?? [];
      const total = typeof json.data.total === "number" ? json.data.total : items.length;
      setPendingOrders(items);
      setPendingCount(total);

      if (!initializedNotifRef.current) {
        items.forEach((o) => seenOrderIdsRef.current.add(o._id));
        initializedNotifRef.current = true;
      } else {
        const newlyArrived = items.filter((o) => !seenOrderIdsRef.current.has(o._id));
        newlyArrived.forEach((o) => {
          seenOrderIdsRef.current.add(o._id);
          toast({
            title: `New Order #${o.orderNumber} — ${o.customerName} (৳${o.totalAmount})`,
          });
        });
      }
    } catch {
      // Ignore transient network errors during background polling
    }
  }, [toast]);

  useEffect(() => {
    void pollPendingOrders();
    const timer = setInterval(() => {
      void pollPendingOrders();
    }, 10_000);
    return () => clearInterval(timer);
  }, [pollPendingOrders, pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        notifContainerRef.current &&
        !notifContainerRef.current.contains(e.target as Node)
      ) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const isSuperAdmin = admin.role === "super_admin";

  const navGroups = isSuperAdmin
    ? [
        {
          label: "GENERAL",
          items: [
            { href: "/admin", label: "Dashboard", icon: LayoutGrid },
            { href: "/admin/products", label: "Products", icon: Package },
            { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
            { href: "/admin/customers", label: "Customers", icon: UserCheck },
            { href: "/admin/coupons", label: "Coupons", icon: Tag },
          ],
        },
        {
          label: "MARKETING",
          items: [
            { href: "/admin/landing-pages", label: "Landing Pages", icon: Megaphone },
            { href: "/admin/emails", label: "Email Studio", icon: Mail },
            { href: "/admin/tracking", label: "Tracking & CAPI", icon: Activity },
            { href: "/admin/analytics", label: "ROAS & Analytics", icon: BarChart3 },
          ],
        },
        {
          label: "ACCOUNT",
          items: [
            { href: "/admin/settings", label: "Settings", icon: Settings },
            { href: "/admin/staff", label: "Manage Staff", icon: Users },
            { href: "/admin/audit-logs", label: "Audit Logs", icon: FileText },
          ],
        },
      ]
    : [
        {
          label: "GENERAL",
          items: [{ href: "/admin/orders", label: "Orders & Verify", icon: ShoppingBag }],
        },
      ];

  const handleLogout = async () => {
    await fetch("/api/v1/auth/admin/logout", { method: "POST" });
    router.push("/admin/login");
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    router.push(`/admin/orders?q=${encodeURIComponent(q)}`);
  };

  const toggleFullscreen = () => {
    if (typeof document === "undefined") return;
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => undefined);
    } else {
      void document.exitFullscreen().catch(() => undefined);
    }
  };

  const initials = admin.name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const SidebarContent = (
    <div className="flex h-full flex-col bg-[#111315] text-slate-300">
      <div className="flex h-16 items-center justify-between px-5">
        <Link href="/admin" className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white p-0.5 shadow-sm">
            <img
              src="/images/digiperch-icon.png"
              alt="DigiPerch"
              className="h-full w-full object-contain"
            />
          </span>
          <span className="text-lg font-bold tracking-tight">
            <span className="text-[#44ED90]">Digi</span>
            <span className="text-white">Perch</span>
          </span>
        </Link>
        <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-medium text-slate-300">
          {admin.role === "super_admin" ? "Admin" : "Staff"}
        </span>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        {navGroups.map((group) => (
          <div key={group.label} className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-semibold tracking-widest text-slate-500">
              {group.label}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
                    active
                      ? "bg-[#22252A] font-semibold text-white"
                      : "text-slate-400 hover:bg-white/5 hover:text-slate-100"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? "text-[#44ED90]" : "text-slate-400"}`} />
                  <span className="flex-1">{item.label}</span>
                  {item.href === "/admin/orders" && pendingCount > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-bold text-white">
                      {pendingCount > 99 ? "99+" : pendingCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4 space-y-2">
        {!isSuperAdmin && (
          <p className="flex items-center gap-1.5 rounded-md bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-300">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            Staff Verifier Mode
          </p>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-400 transition hover:bg-white/5 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen overflow-x-hidden bg-[#FAFAFA]">
      {/* Desktop Dark Sidebar */}
      <aside className="hidden w-60 shrink-0 lg:block">{SidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-60 shrink-0 shadow-xl">{SidebarContent}</div>
          <button
            type="button"
            aria-label="Close navigation"
            className="flex-1 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <button
            type="button"
            aria-label="Close"
            onClick={() => setMobileOpen(false)}
            className="absolute right-4 top-4 rounded-full bg-white p-2 shadow"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean White Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-100 bg-white px-4 sm:px-8">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <form onSubmit={handleSearch} className="w-full max-w-xs sm:max-w-sm">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search orders, TrxID..."
                  className="h-9 w-full rounded-lg border border-slate-200/80 bg-slate-50/70 pl-9 pr-3 text-sm text-slate-700 outline-none transition focus:border-slate-400 focus:bg-white"
                />
              </div>
            </form>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/en"
              target="_blank"
              title="Open Storefront"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200/70 bg-white text-slate-600 transition hover:bg-slate-50"
            >
              <ExternalLink className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={toggleFullscreen}
              title="Toggle Fullscreen"
              className="hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-200/70 bg-white text-slate-600 transition hover:bg-slate-50 sm:inline-flex"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
            <div className="relative" ref={notifContainerRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                title="Order Notifications"
                aria-label="Order Notifications"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200/70 bg-white text-slate-600 transition hover:bg-slate-50"
              >
                <Bell className="h-4 w-4" />
                {pendingCount > 0 && (
                  <>
                    <span className="absolute -right-1 -top-1 inline-flex h-3 w-3 animate-ping rounded-full bg-rose-500 opacity-75" />
                    <span className="absolute -right-1.5 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white shadow-xs">
                      {pendingCount > 99 ? "99+" : pendingCount}
                    </span>
                  </>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-11 z-50 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <span className="text-sm font-bold text-slate-900">
                      Order Notifications
                    </span>
                    <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                      {pendingCount} Pending
                    </span>
                  </div>

                  {pendingOrders.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-slate-500">
                      No pending orders awaiting verification.
                    </div>
                  ) : (
                    <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                      {pendingOrders.map((ord) => (
                        <Link
                          key={ord._id}
                          href="/admin/orders"
                          onClick={() => setNotifOpen(false)}
                          className="flex items-center justify-between gap-2 px-4 py-3 text-xs transition hover:bg-slate-50"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900">
                              <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-rose-500" />
                              #{ord.orderNumber}
                            </p>
                            <p className="truncate text-slate-500">
                              {ord.customerName} • {ord.paymentMethod.toUpperCase()}
                            </p>
                          </div>
                          <span className="shrink-0 font-bold text-slate-900">
                            ৳{ord.totalAmount}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}

                  <Link
                    href="/admin/orders"
                    onClick={() => setNotifOpen(false)}
                    className="block border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-center text-xs font-semibold text-indigo-600 transition hover:bg-slate-100"
                  >
                    Review All Orders →
                  </Link>
                </div>
              )}
            </div>

            <Link href="/admin/staff" className="flex items-center gap-2.5 pl-1">
              {admin.avatarUrl ? (
                <img
                  src={admin.avatarUrl}
                  alt={admin.name}
                  className="h-9 w-9 rounded-full border border-slate-200 object-cover"
                />
              ) : (
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                  {initials || "AD"}
                </span>
              )}
              <div className="hidden text-left leading-tight xl:block">
                <p className="text-xs font-semibold text-slate-900">{admin.name}</p>
                <p className="text-[11px] text-slate-500">
                  {admin.designation || (admin.role === "super_admin" ? "Super Admin" : "Staff")}
                </p>
              </div>
            </Link>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-8">{children}</main>
      </div>
    </div>
  );
}
