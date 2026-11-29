import React from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { Locale, ProductDTO } from "@digital-product/shared";
import { apiFetch } from "@/lib/api";
import { buildAlternates } from "@/lib/seo";
import { ProductCard } from "@/components/storefront/ProductCard";
import { PixelTracker } from "@/components/storefront/PixelTracker";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const typedLocale = (locale === "bn" ? "bn" : "en") as Locale;
  return {
    title: typedLocale === "bn" ? "সব প্রোডাক্ট — DigitalGoods BD" : "All Products — DigitalGoods BD",
    alternates: buildAlternates(typedLocale, "/products"),
  };
}

export default async function CatalogPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; category?: string; productType?: string; minPrice?: string; maxPrice?: string }>;
}) {
  const { locale } = await params;
  const sp = await searchParams;
  const t = await getTranslations({ locale, namespace: "catalog" });

  const qs = new URLSearchParams({ locale, limit: "24" });
  if (sp.q) qs.set("q", sp.q);
  if (sp.category) qs.set("category", sp.category);
  if (sp.productType) qs.set("productType", sp.productType);
  if (sp.minPrice) qs.set("minPrice", sp.minPrice);
  if (sp.maxPrice) qs.set("maxPrice", sp.maxPrice);

  let products: ProductDTO[] = [];
  try {
    const res = await apiFetch<{ items: ProductDTO[] }>(`/api/v1/products?${qs.toString()}`, {
      cache: "no-store",
    });
    if (res.success) products = res.data.items;
  } catch {
    // Graceful empty state
  }

  return (
    <div className="container mx-auto max-w-6xl px-4 py-10">
      <PixelTracker eventName="PageView" />
      <h1 className="text-3xl font-bold text-slate-900">{t("featured")}</h1>

      <form className="mt-6 grid gap-3 rounded-lg border bg-white p-4 sm:grid-cols-5">
        <input
          name="q"
          defaultValue={sp.q || ""}
          placeholder="Keyword..."
          className="rounded-md border px-3 py-2 text-sm"
        />
        <input
          name="category"
          defaultValue={sp.category || ""}
          placeholder="Category"
          className="rounded-md border px-3 py-2 text-sm"
        />
        <select
          name="productType"
          defaultValue={sp.productType || ""}
          className="rounded-md border px-3 py-2 text-sm"
        >
          <option value="">All Types</option>
          <option value="single">Single Product</option>
          <option value="bundle">Bundle Deal</option>
        </select>
        <input
          name="maxPrice"
          type="number"
          defaultValue={sp.maxPrice || ""}
          placeholder="Max BDT (৳)"
          className="rounded-md border px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          {t("applyFilter")}
        </button>
      </form>

      {products.length === 0 ? (
        <p className="mt-8 rounded-lg border bg-white p-8 text-center text-sm text-slate-500">
          {t("noProducts")}
        </p>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product._id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
