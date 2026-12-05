"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Eye, RefreshCw, Search, UserCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface AdminCustomerRow {
  _id: string;
  email: string;
  name: string;
  phone: string;
  preferredLocale: "en" | "bn";
  marketingOptIn: boolean;
  isSuppressed: boolean;
  lastLogin: string | null;
  createdAt: string;
  orderCount: number;
  paidOrderCount: number;
  totalSpentBdt: number;
}

interface CustomerOrderSummary {
  _id: string;
  orderNumber: string;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  couponCode: string | null;
  createdAt: string;
  items: Array<{ title: string; price: number }>;
}

export default function AdminCustomersPage() {
  const [items, setItems] = useState<AdminCustomerRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  const [selected, setSelected] = useState<AdminCustomerRow | null>(null);
  const [selectedOrders, setSelectedOrders] = useState<CustomerOrderSummary[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const loadCustomers = useCallback(async (targetPage = page, search = q) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(targetPage),
        limit: "20",
      });
      if (search.trim()) params.set("q", search.trim());
      const res = await fetch(`/api/v1/admin/customers?${params.toString()}`);
      const json = (await res.json()) as {
        success: boolean;
        data?: { items: AdminCustomerRow[]; total: number; totalPages: number };
      };
      if (json.success && json.data) {
        setItems(json.data.items);
        setTotal(json.data.total);
        setTotalPages(Math.max(1, json.data.totalPages));
      }
    } finally {
      setLoading(false);
    }
  }, [page, q]);

  useEffect(() => {
    void loadCustomers(page, q);
  }, [page, loadCustomers]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    void loadCustomers(1, q);
  };

  const openDetails = async (customer: AdminCustomerRow) => {
    setSelected(customer);
    setSelectedOrders([]);
    setLoadingDetails(true);
    try {
      const res = await fetch(`/api/v1/admin/customers/${customer._id}`);
      const json = (await res.json()) as {
        success: boolean;
        data?: { orders: CustomerOrderSummary[] };
      };
      if (json.success && json.data) {
        setSelectedOrders(json.data.orders);
      }
    } finally {
      setLoadingDetails(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <UserCheck className="h-6 w-6 text-emerald-600" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Registered Customers</h1>
            <p className="text-sm text-slate-500">Total customers: {total}</p>
          </div>
        </div>

        <form onSubmit={handleSearch} className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, email or phone..."
            className="min-w-0 flex-1 bg-white sm:w-64 sm:flex-none"
          />
          <Button type="submit" size="sm" variant="sky" className="gap-1.5">
            <Search className="h-3.5 w-3.5" />
            Search
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => void loadCustomers(page, q)}
            disabled={loading}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </form>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-[#EEF7EE] p-4">
          <p className="text-xs font-medium text-slate-600">Total Registered</p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900">{total}</p>
        </div>
        <div className="rounded-2xl bg-[#ECFDF5] p-4">
          <p className="text-xs font-medium text-slate-600">Paid Buyers (Page)</p>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-700">
            {items.filter((c) => c.paidOrderCount > 0).length}
          </p>
        </div>
        <div className="rounded-2xl bg-[#EFF4FE] p-4">
          <p className="text-xs font-medium text-slate-600">Marketing Opt-In</p>
          <p className="mt-1.5 text-2xl font-extrabold text-sky-700">
            {items.filter((c) => c.marketingOptIn).length}
          </p>
        </div>
        <div className="rounded-2xl bg-[#FDF3EA] p-4">
          <p className="text-xs font-medium text-slate-600">Spend (Page)</p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
            ৳{items.reduce((s, c) => s + c.totalSpentBdt, 0).toLocaleString()}
          </p>
        </div>
      </div>

      <Table className="min-w-[820px]">
        <TableHeader>
          <TableRow>
            <TableHead>Customer</TableHead>
            <TableHead>Phone</TableHead>
            <TableHead>Locale</TableHead>
            <TableHead>Orders</TableHead>
            <TableHead>Total Spent</TableHead>
            <TableHead>Email Status</TableHead>
            <TableHead>Joined</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.length === 0 ? (
            <TableRow>
              <TableCell colSpan={8} className="py-8 text-center text-slate-500">
                {loading ? "Loading customers..." : "No registered customers found."}
              </TableCell>
            </TableRow>
          ) : (
            items.map((c) => (
              <TableRow key={c._id}>
                <TableCell>
                  <p className="font-semibold text-slate-900">{c.name}</p>
                  <p className="text-xs text-slate-500">{c.email}</p>
                </TableCell>
                <TableCell className="text-sm">{c.phone}</TableCell>
                <TableCell>
                  <Badge variant="outline">{c.preferredLocale.toUpperCase()}</Badge>
                </TableCell>
                <TableCell>
                  <span className="font-medium">{c.paidOrderCount}</span>
                  <span className="text-xs text-slate-400"> / {c.orderCount}</span>
                </TableCell>
                <TableCell className="font-semibold">৳{c.totalSpentBdt.toLocaleString()}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    <Badge variant={c.marketingOptIn ? "success" : "secondary"}>
                      {c.marketingOptIn ? "Opted-in" : "Transactional"}
                    </Badge>
                    {c.isSuppressed && <Badge variant="destructive">Suppressed</Badge>}
                  </div>
                </TableCell>
                <TableCell className="text-xs text-slate-500">
                  {new Date(c.createdAt).toLocaleDateString()}
                </TableCell>
                <TableCell>
                  <Button
                    size="sm"
                    variant="sky"
                    onClick={() => void openDetails(c)}
                    className="gap-1"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Details
                  </Button>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </Button>
          <span className="text-sm text-slate-600">
            Page {page} of {totalPages}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next
          </Button>
        </div>
      )}

      <Dialog open={!!selected} onOpenChange={(v) => !v && setSelected(null)}>
        <DialogHeader>
          <DialogTitle>{selected?.name}</DialogTitle>
        </DialogHeader>
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="grid gap-2 rounded-md border bg-slate-50 p-3 sm:grid-cols-2">
              <div>
                <span className="text-xs text-slate-500">Email:</span>
                <p className="font-medium">{selected.email}</p>
              </div>
              <div>
                <span className="text-xs text-slate-500">Phone:</span>
                <p className="font-medium">{selected.phone}</p>
              </div>
              <div>
                <span className="text-xs text-slate-500">Last Login:</span>
                <p>{selected.lastLogin ? new Date(selected.lastLogin).toLocaleString() : "Never"}</p>
              </div>
              <div>
                <span className="text-xs text-slate-500">Total Paid Spend:</span>
                <p className="font-semibold text-emerald-700">
                  ৳{selected.totalSpentBdt.toLocaleString()}
                </p>
              </div>
            </div>

            <div>
              <h3 className="mb-2 font-semibold text-slate-900">Order History</h3>
              {loadingDetails ? (
                <p className="text-slate-500">Loading orders...</p>
              ) : selectedOrders.length === 0 ? (
                <p className="text-slate-500">No orders placed yet.</p>
              ) : (
                <div className="max-h-64 space-y-2 overflow-y-auto">
                  {selectedOrders.map((ord) => (
                    <div
                      key={ord._id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border p-2.5"
                    >
                      <div>
                        <p className="font-mono text-xs font-semibold">#{ord.orderNumber}</p>
                        <p className="text-xs text-slate-500">
                          {new Date(ord.createdAt).toLocaleDateString()} • {ord.paymentMethod}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={ord.paymentStatus === "paid" ? "success" : "secondary"}>
                          {ord.paymentStatus}
                        </Badge>
                        <span className="font-semibold">৳{ord.totalAmount}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setSelected(null)}>
            Close
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
