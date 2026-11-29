"use client";

import React, { useEffect, useState, useCallback } from "react";
import type { CouponDTO } from "@digital-product/shared";
import { Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";

export default function AdminCouponsPage() {
  const { toast } = useToast();
  const [coupons, setCoupons] = useState<CouponDTO[]>([]);
  const [open, setOpen] = useState(false);

  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"percentage" | "fixed">("percentage");
  const [discountValue, setDiscountValue] = useState("20");
  const [minOrderAmount, setMinOrderAmount] = useState("0");
  const [usageLimitTotal, setUsageLimitTotal] = useState("100");
  const [expiresDays, setExpiresDays] = useState("30");

  const loadCoupons = useCallback(async () => {
    const res = await fetch("/api/v1/admin/coupons");
    const json = (await res.json()) as { success: boolean; data?: { items: CouponDTO[] } };
    if (json.success && json.data) setCoupons(json.data.items);
  }, []);

  useEffect(() => {
    void loadCoupons();
  }, [loadCoupons]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const startDate = new Date();
    const expiresAt = new Date(Date.now() + Number(expiresDays) * 24 * 3600 * 1000);

    const res = await fetch("/api/v1/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        discountType,
        discountValue: Number(discountValue),
        minOrderAmount: Number(minOrderAmount),
        usageLimitTotal: usageLimitTotal ? Number(usageLimitTotal) : null,
        startDate: startDate.toISOString(),
        expiresAt: expiresAt.toISOString(),
      }),
    });
    const json = (await res.json()) as { success: boolean; error?: { message: string } };
    if (json.success) {
      toast({ title: "Coupon created" });
      setOpen(false);
      void loadCoupons();
    } else {
      toast({ title: json.error?.message || "Failed", variant: "destructive" });
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/v1/admin/coupons/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Coupon deleted" });
      void loadCoupons();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Coupons &amp; Promotions</h1>
        <Button onClick={() => setOpen(true)} className="gap-2 bg-emerald-600 hover:bg-emerald-700">
          <Plus className="h-4 w-4" />
          New Coupon
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Code</TableHead>
            <TableHead>Discount</TableHead>
            <TableHead>Usage</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {coupons.map((c) => (
            <TableRow key={c._id}>
              <TableCell className="font-mono font-bold">{c.code}</TableCell>
              <TableCell>
                {c.discountType === "percentage" ? `${c.discountValue}%` : `৳${c.discountValue}`}
              </TableCell>
              <TableCell>
                {c.usedCount} / {c.usageLimitTotal ?? "∞"}
              </TableCell>
              <TableCell>
                <Badge variant={c.isActive ? "success" : "secondary"}>
                  {c.isActive ? "Active" : "Paused"}
                </Badge>
              </TableCell>
              <TableCell>
                <Button size="sm" variant="ghost" onClick={() => void handleDelete(c._id)} className="text-red-600">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogHeader>
          <DialogTitle>Create Non-Stacking Coupon</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Coupon Code</Label>
              <Input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="FLASH20" />
            </div>
            <div>
              <Label>Type</Label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as "percentage" | "fixed")}
                className="flex h-10 w-full rounded-md border px-3 text-sm"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed BDT (৳)</option>
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label>Value</Label>
              <Input type="number" required value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} />
            </div>
            <div>
              <Label>Min Regular Subtotal (৳)</Label>
              <Input type="number" value={minOrderAmount} onChange={(e) => setMinOrderAmount(e.target.value)} />
            </div>
            <div>
              <Label>Global Limit</Label>
              <Input type="number" value={usageLimitTotal} onChange={(e) => setUsageLimitTotal(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Valid For (Days)</Label>
            <Input type="number" value={expiresDays} onChange={(e) => setExpiresDays(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700">
              Create Coupon
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
