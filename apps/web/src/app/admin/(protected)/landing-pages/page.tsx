"use client";

import React, { useEffect, useState, useCallback } from "react";
import type { ProductDTO } from "@digital-product/shared";
import { Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";

interface LandingPageRow {
  _id: string;
  title: string;
  slug: string;
  autoCouponCode?: string | null;
  hideHeaderFooter: boolean;
  noIndex: boolean;
  isActive: boolean;
  targetProductId?: { title: string; price: number };
}

export default function AdminLandingPagesPage() {
  const { toast } = useToast();
  const [pages, setPages] = useState<LandingPageRow[]>([]);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [open, setOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [targetProductId, setTargetProductId] = useState("");
  const [autoCouponCode, setAutoCouponCode] = useState("");
  const [headline, setHeadline] = useState("");
  const [hideHeaderFooter, setHideHeaderFooter] = useState(true);
  const [noIndex, setNoIndex] = useState(false);
  const [isActive, setIsActive] = useState(true);

  const loadData = useCallback(async () => {
    const [lpRes, prodRes] = await Promise.all([
      fetch("/api/v1/admin/landing-pages"),
      fetch("/api/v1/admin/products?limit=50"),
    ]);
    const lpJson = (await lpRes.json()) as { success: boolean; data?: { items: LandingPageRow[] } };
    const prodJson = (await prodRes.json()) as { success: boolean; data?: { items: ProductDTO[] } };
    if (lpJson.success && lpJson.data) setPages(lpJson.data.items);
    if (prodJson.success && prodJson.data) {
      setProducts(prodJson.data.items);
      if (prodJson.data.items[0] && !targetProductId) {
        setTargetProductId(prodJson.data.items[0]._id);
      }
    }
  }, [targetProductId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const sections = [
      { type: "countdown", order: 0, isEnabled: true, content: { label: "Flash Offer Ends In:" } },
      { type: "hero", order: 1, isEnabled: true, content: { headline: headline || title } },
      { type: "express_checkout", order: 2, isEnabled: true, content: { heading: "Complete Your Order" } },
    ];

    const res = await fetch("/api/v1/admin/landing-pages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        slug,
        targetProductId,
        autoCouponCode: autoCouponCode.trim() ? autoCouponCode.trim().toUpperCase() : null,
        sections,
        hideHeaderFooter,
        noIndex,
        isActive,
      }),
    });

    const json = (await res.json()) as { success: boolean; error?: { message: string } };
    if (json.success) {
      toast({ title: "Landing page created" });
      setOpen(false);
      void loadData();
    } else {
      toast({ title: json.error?.message || "Create failed", variant: "destructive" });
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/v1/admin/landing-pages/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Landing page deleted" });
      void loadData();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Sales Landing Page Builder</h1>
        <Button onClick={() => setOpen(true)} className="gap-2 bg-emerald-600 hover:bg-emerald-700">
          <Plus className="h-4 w-4" />
          New Landing Page
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Title &amp; URL</TableHead>
            <TableHead>Target Product</TableHead>
            <TableHead>Auto Coupon</TableHead>
            <TableHead>Flags</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {pages.map((lp) => (
            <TableRow key={lp._id}>
              <TableCell>
                <p className="font-semibold">{lp.title}</p>
                <p className="font-mono text-xs text-emerald-700">/en/lp/{lp.slug}</p>
              </TableCell>
              <TableCell>{lp.targetProductId?.title || "-"}</TableCell>
              <TableCell>{lp.autoCouponCode || "-"}</TableCell>
              <TableCell className="space-x-1">
                <Badge variant={lp.isActive ? "success" : "secondary"}>
                  {lp.isActive ? "Active" : "Draft"}
                </Badge>
                {lp.noIndex && <Badge variant="outline">noindex</Badge>}
                {lp.hideHeaderFooter && <Badge variant="outline">Ad Mode</Badge>}
              </TableCell>
              <TableCell>
                <Button size="sm" variant="ghost" onClick={() => void handleDelete(lp._id)} className="text-red-600">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogHeader>
          <DialogTitle>Create Sales Landing Page</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Campaign Title</Label>
              <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div>
              <Label>URL Slug (/lp/slug)</Label>
              <Input required value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="eid-bundle-offer" />
            </div>
          </div>

          <div>
            <Label>Hero Headline</Label>
            <Input value={headline} onChange={(e) => setHeadline(e.target.value)} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Target Product / Bundle</Label>
              <select
                required
                value={targetProductId}
                onChange={(e) => setTargetProductId(e.target.value)}
                className="flex h-10 w-full rounded-md border px-3 text-sm"
              >
                {products.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.title} (৳{p.discountPrice ?? p.price})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Auto-Apply Coupon Code (Optional)</Label>
              <Input value={autoCouponCode} onChange={(e) => setAutoCouponCode(e.target.value.toUpperCase())} />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={hideHeaderFooter} onChange={(e) => setHideHeaderFooter(e.target.checked)} />
              Distraction-Free (Hide Header/Footer)
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={noIndex} onChange={(e) => setNoIndex(e.target.checked)} />
              Set noindex (Paid Ads Only)
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              Publish Immediately
            </label>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700">
              Create Landing Page
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
