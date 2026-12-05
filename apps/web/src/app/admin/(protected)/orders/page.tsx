"use client";

import React, { useEffect, useState, useCallback } from "react";
import type { OrderDTO } from "@digital-product/shared";
import { Check, Loader2, RotateCcw, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";

export default function AdminOrdersPage() {
  const { toast } = useToast();
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [statusFilter, setStatusFilter] = useState("pending_verification");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<"super_admin" | "staff_verifier">("staff_verifier");

  const [rejectTarget, setRejectTarget] = useState<OrderDTO | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [refundTarget, setRefundTarget] = useState<OrderDTO | null>(null);
  const [refundReason, setRefundReason] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set("paymentStatus", statusFilter);
      if (search.trim()) qs.set("q", search.trim());

      const res = await fetch(`/api/v1/admin/orders?${qs.toString()}`);
      const json = (await res.json()) as { success: boolean; data?: { items: OrderDTO[] } };
      if (json.success && json.data) setOrders(json.data.items);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    void fetch("/api/v1/auth/admin/me")
      .then((r) => r.json())
      .then((j: { success: boolean; data?: { admin: { role: "super_admin" | "staff_verifier" } } }) => {
        if (j.success && j.data) setRole(j.data.admin.role);
      });
    void loadOrders();
  }, [loadOrders]);

  const handleApprove = async (id: string) => {
    const res = await fetch(`/api/v1/admin/orders/${id}/approve`, { method: "POST" });
    const json = (await res.json()) as { success: boolean; error?: { message: string } };
    if (json.success) {
      toast({ title: "Order approved & download links dispatched" });
      void loadOrders();
    } else {
      toast({ title: json.error?.message || "Approve failed", variant: "destructive" });
    }
  };

  const handleReject = async () => {
    if (!rejectTarget) return;
    const res = await fetch(`/api/v1/admin/orders/${rejectTarget._id}/reject`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rejectionReason: rejectReason }),
    });
    const json = (await res.json()) as { success: boolean; error?: { message: string } };
    if (json.success) {
      toast({ title: "Order rejected & coupon released" });
      setRejectTarget(null);
      setRejectReason("");
      void loadOrders();
    } else {
      toast({ title: json.error?.message || "Reject failed", variant: "destructive" });
    }
  };

  const handleRefund = async () => {
    if (!refundTarget) return;
    const res = await fetch(`/api/v1/admin/orders/${refundTarget._id}/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: refundReason }),
    });
    const json = (await res.json()) as { success: boolean; error?: { message: string } };
    if (json.success) {
      toast({ title: "Order refunded & tokens revoked" });
      setRefundTarget(null);
      setRefundReason("");
      void loadOrders();
    } else {
      toast({ title: json.error?.message || "Refund failed", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Orders &amp; Verification Queue</h1>
          <p className="text-sm text-slate-500">Verify MFS transactions, approve downloads, or manage refunds</p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Order #, Email, Phone, TrxID..."
            className="w-full bg-white sm:w-60"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 sm:w-auto"
          >
            <option value="">All Statuses</option>
            <option value="pending_verification">Pending Verification</option>
            <option value="pending">Pending Automated</option>
            <option value="paid">Paid</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-[#FDF3EA] p-4">
          <p className="text-xs font-medium text-slate-600">Orders in View</p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900">{orders.length}</p>
        </div>
        <div className="rounded-2xl bg-[#FDF2F4] p-4">
          <p className="text-xs font-medium text-slate-600">Pending Verification</p>
          <p className="mt-1.5 text-2xl font-extrabold text-rose-700">
            {orders.filter((o) => o.paymentStatus === "pending_verification").length}
          </p>
        </div>
        <div className="rounded-2xl bg-[#ECFDF5] p-4">
          <p className="text-xs font-medium text-slate-600">Paid Orders</p>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-700">
            {orders.filter((o) => o.paymentStatus === "paid").length}
          </p>
        </div>
        <div className="rounded-2xl bg-[#EFF4FE] p-4">
          <p className="text-xs font-medium text-slate-600">Total Value</p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
            ৳{orders.reduce((s, o) => s + o.totalAmount, 0).toLocaleString()}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
        </div>
      ) : (
        <Table className="min-w-[760px]">
          <TableHeader>
            <TableRow>
              <TableHead>Order #</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Amount / Coupon</TableHead>
              <TableHead>Payment / TrxID</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.map((ord) => (
              <TableRow key={ord._id}>
                <TableCell className="font-mono text-xs font-bold">{ord.orderNumber}</TableCell>
                <TableCell>
                  <p className="font-medium">{ord.customerName}</p>
                  <p className="text-xs text-slate-500">{ord.customerEmail}</p>
                  <p className="text-xs text-slate-500">{ord.customerPhone}</p>
                </TableCell>
                <TableCell>
                  <p className="font-bold">৳{ord.totalAmount}</p>
                  {ord.couponCode && (
                    <Badge variant="outline" className="mt-1 text-[10px]">
                      {ord.couponCode} (-৳{ord.discountAmount})
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="text-xs">
                  <p className="capitalize font-medium">
                    {ord.paymentMode} / {ord.paymentMethod}
                  </p>
                  {ord.senderNumber && <p>From: {ord.senderNumber}</p>}
                  {ord.transactionId && (
                    <p className="font-mono font-bold text-emerald-700">{ord.transactionId}</p>
                  )}
                </TableCell>
                <TableCell>
                  <Badge
                    variant={
                      ord.paymentStatus === "paid"
                        ? "success"
                        : ord.paymentStatus === "pending_verification"
                          ? "destructive"
                          : "secondary"
                    }
                  >
                    {ord.paymentStatus}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1.5">
                    {(ord.paymentStatus === "pending_verification" ||
                      ord.paymentStatus === "pending") && (
                      <>
                        <Button
                          size="sm"
                          onClick={() => void handleApprove(ord._id)}
                          className="h-8 bg-emerald-600 hover:bg-emerald-700"
                        >
                          <Check className="mr-1 h-3.5 w-3.5" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => setRejectTarget(ord)}
                          className="h-8"
                        >
                          <X className="mr-1 h-3.5 w-3.5" />
                          Reject
                        </Button>
                      </>
                    )}
                    {role === "super_admin" && ord.paymentStatus === "paid" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setRefundTarget(ord)}
                        className="h-8 text-red-600"
                      >
                        <RotateCcw className="mr-1 h-3.5 w-3.5" />
                        Refund
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={!!rejectTarget} onOpenChange={(o) => !o && setRejectTarget(null)}>
        <DialogHeader>
          <DialogTitle>Reject Order {rejectTarget?.orderNumber}</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          <p className="text-sm text-slate-600">
            Enter the rejection reason (sent to customer; any reserved coupon will be released).
          </p>
          <Input
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g., TrxID not found in bKash statement"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setRejectTarget(null)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={() => void handleReject()}>
            Confirm Reject
          </Button>
        </DialogFooter>
      </Dialog>

      <Dialog open={!!refundTarget} onOpenChange={(o) => !o && setRefundTarget(null)}>
        <DialogHeader>
          <DialogTitle>Refund Order {refundTarget?.orderNumber}</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          <p className="text-sm text-slate-600">
            Refunding will automatically revoke all active download tokens for this order.
          </p>
          <Input
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            placeholder="Refund reason"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setRefundTarget(null)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={() => void handleRefund()}>
            Confirm Refund
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
