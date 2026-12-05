"use client";

import React, { useEffect, useState, useCallback } from "react";
import type { ProductDTO } from "@digital-product/shared";
import { Pencil, Plus, Trash2, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";

function uploadFileWithProgress(
  uploadUrl: string,
  file: File,
  onProgress: (pct: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl, true);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Upload failed")));
    xhr.onerror = () => reject(new Error("Network error during R2 upload"));
    xhr.send(file);
  });
}

export default function AdminProductsPage() {
  const { toast } = useToast();
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [titleBn, setTitleBn] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [productType, setProductType] = useState<"single" | "bundle">("single");
  const [bundleIds, setBundleIds] = useState<string[]>([]);
  const [price, setPrice] = useState("500");
  const [discountPrice, setDiscountPrice] = useState("");
  const [category, setCategory] = useState("templates");
  const [demoUrl, setDemoUrl] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [fileKey, setFileKey] = useState("");
  const [fileSize, setFileSize] = useState<number | undefined>();
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [uploadPct, setUploadPct] = useState<number | null>(null);

  const loadProducts = useCallback(async () => {
    const res = await fetch("/api/v1/admin/products?limit=50");
    const json = (await res.json()) as { success: boolean; data?: { items: ProductDTO[] } };
    if (json.success && json.data) setProducts(json.data.items);
  }, []);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const handleR2Upload = async (file: File, bucketType: "private" | "public") => {
    setUploadPct(0);
    try {
      const presignRes = await fetch("/api/v1/admin/uploads/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bucketType,
          fileName: file.name,
          contentType: file.type || "application/octet-stream",
          fileSize: file.size,
        }),
      });
      const presignJson = (await presignRes.json()) as {
        success: boolean;
        data?: { uploadUrl: string; fileKey: string; publicUrl?: string };
        error?: { message: string; details?: Array<{ field: string; message: string }> };
      };
      if (!presignJson.success || !presignJson.data) {
        const detailText = presignJson.error?.details
          ?.map((d) => `${d.field}: ${d.message}`)
          .join(", ");
        toast({
          title: detailText
            ? `${presignJson.error?.message}: ${detailText}`
            : presignJson.error?.message || "Presign failed",
          variant: "destructive",
        });
        return;
      }
      await uploadFileWithProgress(presignJson.data.uploadUrl, file, setUploadPct);
      if (bucketType === "public" && presignJson.data.publicUrl) {
        setThumbnailUrl(presignJson.data.publicUrl);
      } else {
        setFileKey(presignJson.data.fileKey);
        setFileSize(file.size);
      }
      toast({ title: `Uploaded ${file.name}` });
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Upload failed",
        variant: "destructive",
      });
    } finally {
      setUploadPct(null);
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setTitle("");
    setTitleBn("");
    setSlug("");
    setDescription("");
    setProductType("single");
    setBundleIds([]);
    setPrice("500");
    setDiscountPrice("");
    setCategory("templates");
    setDemoUrl("");
    setThumbnailUrl("");
    setFileKey("");
    setFileSize(undefined);
    setMetaTitle("");
    setMetaDescription("");
    setOpen(true);
  };

  const openEdit = (p: ProductDTO) => {
    setEditingId(p._id);
    setTitle(p.title);
    setTitleBn(p.titleBn ?? "");
    setSlug(p.slug);
    setDescription(p.description);
    setProductType(p.productType);
    setBundleIds(p.bundleProductIds ?? []);
    setPrice(String(p.price));
    setDiscountPrice(p.discountPrice ? String(p.discountPrice) : "");
    setCategory(p.category);
    setDemoUrl(p.demoUrl ?? "");
    setThumbnailUrl(p.thumbnailUrl);
    setFileKey((p as ProductDTO & { fileKey?: string }).fileKey ?? "");
    setFileSize(p.fileSize ?? undefined);
    setMetaTitle(p.metaTitle ?? "");
    setMetaDescription(p.metaDescription ?? "");
    setOpen(true);
  };

  const handleCreateOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const isEdit = Boolean(editingId);
    const url = isEdit ? `/api/v1/admin/products/${editingId}` : "/api/v1/admin/products";
    const method = isEdit ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        ...(titleBn ? { titleBn } : {}),
        slug,
        description,
        productType,
        bundleProductIds: productType === "bundle" ? bundleIds : [],
        price: Number(price),
        discountPrice: discountPrice ? Number(discountPrice) : null,
        category,
        ...(demoUrl ? { demoUrl } : { demoUrl: null }),
        thumbnailUrl,
        ...(fileKey ? { fileKey } : {}),
        ...(fileSize ? { fileSize } : {}),
        ...(metaTitle ? { metaTitle } : {}),
        ...(metaDescription ? { metaDescription } : {}),
      }),
    });
    const json = (await res.json()) as {
      success: boolean;
      error?: { message: string; details?: Array<{ field: string; message: string }> };
    };
    if (json.success) {
      toast({ title: isEdit ? "Product updated" : "Product created" });
      setOpen(false);
      setEditingId(null);
      void loadProducts();
    } else {
      const detailText = json.error?.details
        ?.map((d) => `${d.field}: ${d.message}`)
        .join(", ");
      toast({
        title: detailText
          ? `${json.error?.message}: ${detailText}`
          : json.error?.message || (isEdit ? "Update failed" : "Create failed"),
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/v1/admin/products/${id}`, { method: "DELETE" });
    const json = (await res.json()) as { success: boolean; error?: { message: string } };
    if (json.success) {
      toast({ title: "Product deleted" });
      void loadProducts();
    } else {
      toast({ title: json.error?.message || "Delete failed", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Products &amp; Bundles</h1>
          <p className="text-sm text-slate-500">Manage digital assets, pricing, thumbnails, and bundle deals</p>
        </div>
        <Button onClick={openCreate} variant="default" className="gap-2">
          <Plus className="h-4 w-4" />
          Add Product / Bundle
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-[#EFF4FE] p-4">
          <p className="text-xs font-medium text-slate-600">Total Products</p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900">{products.length}</p>
        </div>
        <div className="rounded-2xl bg-[#ECFDF5] p-4">
          <p className="text-xs font-medium text-slate-600">Single Assets</p>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-700">
            {products.filter((p) => p.productType === "single").length}
          </p>
        </div>
        <div className="rounded-2xl bg-[#FDF3EA] p-4">
          <p className="text-xs font-medium text-slate-600">Bundle Deals</p>
          <p className="mt-1.5 text-2xl font-extrabold text-amber-800">
            {products.filter((p) => p.productType === "bundle").length}
          </p>
        </div>
        <div className="rounded-2xl bg-[#FDF2F4] p-4">
          <p className="text-xs font-medium text-slate-600">Discounted Offers</p>
          <p className="mt-1.5 text-2xl font-extrabold text-rose-700">
            {products.filter((p) => p.discountPrice !== null).length}
          </p>
        </div>
      </div>

      <Table className="min-w-[640px]">
        <TableHeader>
          <TableRow>
            <TableHead>Title</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Price (BDT)</TableHead>
            <TableHead>Category</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {products.map((p) => (
            <TableRow key={p._id}>
              <TableCell>
                <p className="font-semibold">{p.title}</p>
                <p className="font-mono text-xs text-slate-500">/{p.slug}</p>
              </TableCell>
              <TableCell>
                <Badge variant={p.productType === "bundle" ? "default" : "secondary"}>
                  {p.productType}
                </Badge>
              </TableCell>
              <TableCell>
                {p.discountPrice ? (
                  <span>
                    <strong>৳{p.discountPrice}</strong>{" "}
                    <span className="text-xs text-slate-400 line-through">৳{p.price}</span>
                  </span>
                ) : (
                  <strong>৳{p.price}</strong>
                )}
              </TableCell>
              <TableCell>{p.category}</TableCell>
              <TableCell className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="sky"
                  onClick={() => openEdit(p)}
                  title="Edit product"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="softDanger"
                  onClick={() => void handleDelete(p._id)}
                  title="Delete product"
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
          <DialogTitle>{editingId ? "Edit Product or Bundle" : "Create Product or Bundle"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleCreateOrUpdate} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Title (EN)</Label>
              <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div>
              <Label>Title (BN)</Label>
              <Input value={titleBn} onChange={(e) => setTitleBn(e.target.value)} />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label>Slug</Label>
              <Input required value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="ui-kit-pro" />
            </div>
            <div>
              <Label>Category</Label>
              <Input required value={category} onChange={(e) => setCategory(e.target.value)} />
            </div>
            <div>
              <Label>Type</Label>
              <select
                value={productType}
                onChange={(e) => setProductType(e.target.value as "single" | "bundle")}
                className="flex h-10 w-full rounded-md border px-3 text-sm"
              >
                <option value="single">Single Product</option>
                <option value="bundle">Bundle Deal</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label>Price (৳)</Label>
              <Input type="number" required value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
            <div>
              <Label>Discount Price (৳)</Label>
              <Input type="number" value={discountPrice} onChange={(e) => setDiscountPrice(e.target.value)} />
            </div>
            <div>
              <Label>Live Demo URL</Label>
              <Input value={demoUrl} onChange={(e) => setDemoUrl(e.target.value)} />
            </div>
          </div>

          <div>
            <Label>Description</Label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-md border p-2 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Thumbnail URL (or Upload Image)</Label>
              <Input required value={thumbnailUrl} onChange={(e) => setThumbnailUrl(e.target.value)} />
              <label className="mt-1.5 inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-emerald-700">
                <Upload className="h-3.5 w-3.5" />
                Upload Image
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) void handleR2Upload(f, "public");
                  }}
                />
              </label>
            </div>

            {productType === "single" && (
              <div>
                <Label>Private Digital File Key (Server / Private Storage)</Label>
                <Input
                  required={!editingId}
                  value={fileKey}
                  onChange={(e) => setFileKey(e.target.value)}
                  placeholder="Upload file below or keep existing"
                />
                <label className="mt-1.5 inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-emerald-700">
                  <Upload className="h-3.5 w-3.5" />
                  Upload Digital Asset (max 2GB)
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) void handleR2Upload(f, "private");
                    }}
                  />
                </label>
              </div>
            )}
          </div>

          {uploadPct !== null && (
            <div className="space-y-1">
              <div className="h-2 w-full overflow-hidden rounded bg-slate-200">
                <div className="h-full bg-emerald-600 transition-all" style={{ width: `${uploadPct}%` }} />
              </div>
              <p className="text-xs text-slate-600">Uploading: {uploadPct}%</p>
            </div>
          )}

          {productType === "bundle" && (
            <div>
              <Label>Select Bundle Single Products (min 2)</Label>
              <div className="mt-1 max-h-32 overflow-y-auto rounded border p-2 space-y-1">
                {products
                  .filter((p) => p.productType === "single")
                  .map((p) => (
                    <label key={p._id} className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={bundleIds.includes(p._id)}
                        onChange={(e) =>
                          setBundleIds((prev) =>
                            e.target.checked ? [...prev, p._id] : prev.filter((id) => id !== p._id)
                          )
                        }
                      />
                      {p.title} (৳{p.price})
                    </label>
                  ))}
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>SEO Meta Title</Label>
              <Input value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} />
            </div>
            <div>
              <Label>SEO Meta Description</Label>
              <Input value={metaDescription} onChange={(e) => setMetaDescription(e.target.value)} />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="default">
              Save Product
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
