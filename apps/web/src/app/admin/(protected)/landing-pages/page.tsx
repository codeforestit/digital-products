"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import type { ProductDTO } from "@digital-product/shared";
import { ExternalLink, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";

interface LandingSectionRow {
  type: "hero" | "countdown" | "benefits" | "whats_inside" | "testimonials" | "faq" | "express_checkout";
  order: number;
  isEnabled: boolean;
  content: Record<string, unknown>;
}

interface LandingPageRow {
  _id: string;
  title: string;
  titleBn?: string;
  slug: string;
  autoCouponCode?: string | null;
  hideHeaderFooter: boolean;
  noIndex: boolean;
  isActive: boolean;
  sections?: LandingSectionRow[];
  targetProductId?: { _id?: string; title: string; price: number } | string;
}

export default function AdminLandingPagesPage() {
  const { toast } = useToast();
  const [pages, setPages] = useState<LandingPageRow[]>([]);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [preservedSections, setPreservedSections] = useState<LandingSectionRow[]>([]);

  const [title, setTitle] = useState("");
  const [titleBn, setTitleBn] = useState("");
  const [slug, setSlug] = useState("");
  const [targetProductId, setTargetProductId] = useState("");
  const [autoCouponCode, setAutoCouponCode] = useState("");

  const [logoUrl, setLogoUrl] = useState("");
  const [heroImageUrl, setHeroImageUrl] = useState("");
  const [badgeText, setBadgeText] = useState("Special Launch Offer");
  const [headline, setHeadline] = useState("");
  const [headlineBn, setHeadlineBn] = useState("");
  const [subheadline, setSubheadline] = useState("");
  const [subheadlineBn, setSubheadlineBn] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  const [countdownEnabled, setCountdownEnabled] = useState(true);
  const [countdownLabel, setCountdownLabel] = useState("Flash Offer Ends In:");
  const [benefitsText, setBenefitsText] = useState("");
  const [whatsInsideText, setWhatsInsideText] = useState("");
  const [checkoutHeading, setCheckoutHeading] = useState("Complete Your Order");

  const [hideHeaderFooter, setHideHeaderFooter] = useState(true);
  const [noIndex, setNoIndex] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [uploadingField, setUploadingField] = useState<"logo" | "hero" | null>(null);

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

  const openCreate = () => {
    setEditingId(null);
    setPreservedSections([]);
    setTitle("");
    setTitleBn("");
    setSlug("");
    setTargetProductId(products[0]?._id ?? "");
    setAutoCouponCode("");
    setLogoUrl("");
    setHeroImageUrl("");
    setBadgeText("Special Launch Offer");
    setHeadline("");
    setHeadlineBn("");
    setSubheadline("");
    setSubheadlineBn("");
    setCtaLabel("");
    setCountdownEnabled(true);
    setCountdownLabel("Flash Offer Ends In:");
    setBenefitsText("");
    setWhatsInsideText("");
    setCheckoutHeading("Complete Your Order");
    setHideHeaderFooter(true);
    setNoIndex(false);
    setIsActive(true);
    setOpen(true);
  };

  const openEdit = (lp: LandingPageRow) => {
    const secs = lp.sections ?? [];
    const hero = secs.find((s) => s.type === "hero");
    const countdown = secs.find((s) => s.type === "countdown");
    const benefits = secs.find((s) => s.type === "benefits");
    const whatsInside = secs.find((s) => s.type === "whats_inside");
    const checkout = secs.find((s) => s.type === "express_checkout");

    setEditingId(lp._id);
    setPreservedSections(secs.filter((s) => s.type === "testimonials" || s.type === "faq"));
    setTitle(lp.title);
    setTitleBn(lp.titleBn ?? "");
    setSlug(lp.slug);
    const prodId =
      typeof lp.targetProductId === "string"
        ? lp.targetProductId
        : lp.targetProductId?._id ?? products[0]?._id ?? "";
    setTargetProductId(prodId);
    setAutoCouponCode(lp.autoCouponCode ?? "");

    setLogoUrl((hero?.content?.logoUrl as string) || "");
    setHeroImageUrl((hero?.content?.heroImageUrl as string) || "");
    setBadgeText((hero?.content?.badge as string) || "Special Launch Offer");
    setHeadline((hero?.content?.headline as string) || "");
    setHeadlineBn((hero?.content?.headlineBn as string) || "");
    setSubheadline((hero?.content?.subheadline as string) || "");
    setSubheadlineBn((hero?.content?.subheadlineBn as string) || "");
    setCtaLabel((hero?.content?.ctaLabel as string) || "");

    setCountdownEnabled(countdown ? countdown.isEnabled : false);
    setCountdownLabel((countdown?.content?.label as string) || "Flash Offer Ends In:");

    const bItems = (benefits?.content?.items as string[] | undefined) ?? [];
    setBenefitsText(bItems.join("\n"));

    const wItems = (whatsInside?.content?.items as string[] | undefined) ?? [];
    setWhatsInsideText(wItems.join("\n"));

    setCheckoutHeading((checkout?.content?.heading as string) || "Complete Your Order");
    setHideHeaderFooter(lp.hideHeaderFooter);
    setNoIndex(lp.noIndex);
    setIsActive(lp.isActive);
    setOpen(true);
  };

  const handleImageUpload = async (file: File, target: "logo" | "hero") => {
    setUploadingField(target);
    try {
      const presignRes = await fetch("/api/v1/admin/uploads/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bucketType: "public",
          fileName: file.name,
          contentType: file.type || "image/png",
          fileSize: file.size,
        }),
      });
      const presignJson = (await presignRes.json()) as {
        success: boolean;
        data?: { uploadUrl: string; publicUrl?: string };
        error?: { message: string };
      };
      if (!presignJson.success || !presignJson.data) {
        toast({ title: presignJson.error?.message || "Upload failed", variant: "destructive" });
        return;
      }

      const putRes = await fetch(presignJson.data.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type || "image/png" },
        body: file,
      });
      if (!putRes.ok) {
        toast({ title: "Image upload failed", variant: "destructive" });
        return;
      }

      if (presignJson.data.publicUrl) {
        if (target === "logo") setLogoUrl(presignJson.data.publicUrl);
        else setHeroImageUrl(presignJson.data.publicUrl);
        toast({ title: "Image uploaded" });
      }
    } catch {
      toast({ title: "Network error during image upload", variant: "destructive" });
    } finally {
      setUploadingField(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const benefitsItems = benefitsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const whatsInsideItems = whatsInsideText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const sections: LandingSectionRow[] = [
      {
        type: "countdown",
        order: 0,
        isEnabled: countdownEnabled,
        content: { label: countdownLabel },
      },
      {
        type: "hero",
        order: 1,
        isEnabled: true,
        content: {
          ...(logoUrl.trim() ? { logoUrl: logoUrl.trim() } : {}),
          ...(heroImageUrl.trim() ? { heroImageUrl: heroImageUrl.trim() } : {}),
          badge: badgeText.trim() || "Special Offer",
          headline: headline.trim() || title.trim(),
          ...(headlineBn.trim() ? { headlineBn: headlineBn.trim() } : {}),
          ...(subheadline.trim() ? { subheadline: subheadline.trim() } : {}),
          ...(subheadlineBn.trim() ? { subheadlineBn: subheadlineBn.trim() } : {}),
          ...(ctaLabel.trim() ? { ctaLabel: ctaLabel.trim() } : {}),
        },
      },
      ...(benefitsItems.length > 0
        ? [
            {
              type: "benefits" as const,
              order: 2,
              isEnabled: true,
              content: { heading: "Key Benefits", items: benefitsItems },
            },
          ]
        : []),
      ...(whatsInsideItems.length > 0
        ? [
            {
              type: "whats_inside" as const,
              order: 3,
              isEnabled: true,
              content: { heading: "What's Included", items: whatsInsideItems },
            },
          ]
        : []),
      ...preservedSections.map((s, i) => ({ ...s, order: 4 + i })),
      {
        type: "express_checkout",
        order: 10,
        isEnabled: true,
        content: { heading: checkoutHeading.trim() || "Complete Your Order" },
      },
    ];

    const isEdit = Boolean(editingId);
    const url = isEdit ? `/api/v1/admin/landing-pages/${editingId}` : "/api/v1/admin/landing-pages";
    const method = isEdit ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        ...(titleBn.trim() ? { titleBn: titleBn.trim() } : {}),
        slug,
        targetProductId,
        autoCouponCode: autoCouponCode.trim() ? autoCouponCode.trim().toUpperCase() : null,
        sections,
        hideHeaderFooter,
        noIndex,
        isActive,
      }),
    });

    const json = (await res.json()) as {
      success: boolean;
      error?: { message: string; details?: Array<{ field: string; message: string }> };
    };
    if (json.success) {
      toast({ title: isEdit ? "Landing page updated" : "Landing page created" });
      setOpen(false);
      setEditingId(null);
      void loadData();
    } else {
      const detail = json.error?.details?.map((d) => `${d.field}: ${d.message}`).join(", ");
      toast({
        title: detail ? `${json.error?.message}: ${detail}` : json.error?.message || "Save failed",
        variant: "destructive",
      });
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sales Landing Pages</h1>
          <p className="text-sm text-slate-500">
            Customize high-converting offer pages with custom logos, banners, and Express Checkout
          </p>
        </div>
        <Button onClick={openCreate} variant="default" className="gap-2">
          <Plus className="h-4 w-4" />
          New Landing Page
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-[#EFF4FE] p-4">
          <p className="text-xs font-medium text-slate-600">Total Landing Pages</p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900">{pages.length}</p>
        </div>
        <div className="rounded-2xl bg-[#ECFDF5] p-4">
          <p className="text-xs font-medium text-slate-600">Active Pages</p>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-700">
            {pages.filter((p) => p.isActive).length}
          </p>
        </div>
        <div className="rounded-2xl bg-[#FDF3EA] p-4">
          <p className="text-xs font-medium text-slate-600">With Auto-Coupon</p>
          <p className="mt-1.5 text-2xl font-extrabold text-amber-800">
            {pages.filter((p) => !!p.autoCouponCode).length}
          </p>
        </div>
      </div>

      <Table className="min-w-[680px]">
        <TableHeader>
          <TableRow>
            <TableHead>Title &amp; Slug</TableHead>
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
                <p className="font-semibold text-slate-900">{lp.title}</p>
                <p className="font-mono text-xs text-slate-500">/lp/{lp.slug}</p>
              </TableCell>
              <TableCell>
                {typeof lp.targetProductId === "object" ? lp.targetProductId?.title : "—"}
              </TableCell>
              <TableCell>
                {lp.autoCouponCode ? (
                  <Badge variant="success">{lp.autoCouponCode}</Badge>
                ) : (
                  <span className="text-xs text-slate-400">None</span>
                )}
              </TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-1">
                  {lp.hideHeaderFooter && <Badge variant="outline">Distraction-Free</Badge>}
                  {lp.noIndex && <Badge variant="secondary">noindex</Badge>}
                </div>
              </TableCell>
              <TableCell className="flex flex-wrap items-center gap-1.5">
                <Link href={`/en/lp/${lp.slug}`} target="_blank">
                  <Button size="sm" variant="outline" title="Preview Landing Page">
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </Link>
                <Button size="sm" variant="sky" onClick={() => openEdit(lp)} title="Edit Landing Page">
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="softDanger"
                  onClick={() => void handleDelete(lp._id)}
                  title="Delete Landing Page"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogHeader>
          <DialogTitle>
            {editingId ? "Edit & Customize Landing Page" : "Create Sales Landing Page"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Page Title (EN)</Label>
              <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div>
              <Label>Page Title (BN)</Label>
              <Input value={titleBn} onChange={(e) => setTitleBn(e.target.value)} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label>Slug (/lp/...)</Label>
              <Input
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="eid-mega-offer"
              />
            </div>
            <div>
              <Label>Target Product</Label>
              <select
                value={targetProductId}
                onChange={(e) => setTargetProductId(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 text-sm"
              >
                {products.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.title} (৳{p.discountPrice ?? p.price})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Auto Coupon Code</Label>
              <Input
                value={autoCouponCode}
                onChange={(e) => setAutoCouponCode(e.target.value.toUpperCase())}
                placeholder="WELCOME20"
              />
            </div>
          </div>

          {/* Branding: Logo & Hero Image */}
          <div className="grid gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3 sm:grid-cols-2">
            <div>
              <Label>Custom Logo URL (Optional)</Label>
              <Input
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://..."
              />
              <label className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline">
                <Upload className="h-3.5 w-3.5" />
                {uploadingField === "logo" ? "Uploading..." : "Upload Logo"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) void handleImageUpload(f, "logo");
                  }}
                />
              </label>
            </div>

            <div>
              <Label>Hero Banner Image URL</Label>
              <Input
                value={heroImageUrl}
                onChange={(e) => setHeroImageUrl(e.target.value)}
                placeholder="Defaults to product thumbnail"
              />
              <label className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline">
                <Upload className="h-3.5 w-3.5" />
                {uploadingField === "hero" ? "Uploading..." : "Upload Hero Banner"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) void handleImageUpload(f, "hero");
                  }}
                />
              </label>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Hero Badge</Label>
              <Input value={badgeText} onChange={(e) => setBadgeText(e.target.value)} />
            </div>
            <div>
              <Label>CTA Button Text</Label>
              <Input
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="Order Now — Instant Download"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Hero Headline (EN)</Label>
              <Input value={headline} onChange={(e) => setHeadline(e.target.value)} />
            </div>
            <div>
              <Label>Hero Headline (BN)</Label>
              <Input value={headlineBn} onChange={(e) => setHeadlineBn(e.target.value)} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Hero Subheadline (EN)</Label>
              <textarea
                rows={2}
                value={subheadline}
                onChange={(e) => setSubheadline(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 p-2 text-sm"
              />
            </div>
            <div>
              <Label>Hero Subheadline (BN)</Label>
              <textarea
                rows={2}
                value={subheadlineBn}
                onChange={(e) => setSubheadlineBn(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 p-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Key Benefits (1 per line)</Label>
              <textarea
                rows={3}
                value={benefitsText}
                onChange={(e) => setBenefitsText(e.target.value)}
                placeholder={"Instant bKash/Nagad delivery\nLifetime free updates"}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 p-2 text-sm"
              />
            </div>
            <div>
              <Label>What&apos;s Included (1 per line)</Label>
              <textarea
                rows={3}
                value={whatsInsideText}
                onChange={(e) => setWhatsInsideText(e.target.value)}
                placeholder={"Complete source code\nSetup documentation"}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 p-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Countdown Label</Label>
              <Input
                value={countdownLabel}
                onChange={(e) => setCountdownLabel(e.target.value)}
              />
            </div>
            <div>
              <Label>Express Checkout Heading</Label>
              <Input
                value={checkoutHeading}
                onChange={(e) => setCheckoutHeading(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={countdownEnabled}
                onChange={(e) => setCountdownEnabled(e.target.checked)}
              />
              Show Countdown Timer
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={hideHeaderFooter}
                onChange={(e) => setHideHeaderFooter(e.target.checked)}
              />
              Distraction-Free (Hide Header/Footer)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={noIndex}
                onChange={(e) => setNoIndex(e.target.checked)}
              />
              noindex
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Active
            </label>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="default">
              {editingId ? "Save Changes" : "Save Landing Page"}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
