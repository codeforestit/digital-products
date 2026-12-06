import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PackageOpen, RotateCcw, Search, SlidersHorizontal, Sparkles } from "lucide-react";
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
    title: typedLocale === "bn" ? "সব প্রোডাক্ট — DigiPerch" : "All Products — DigiPerch",
    alternates: buildAlternates(typedLocale, "/products"),
  };
}

export default async function CatalogPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    q?: string;
    category?: string;
    productType?: string;
    minPrice?: string;
    maxPrice?: string;
  }>;
}) {
  const { locale } = await params;
  const isBn = locale === "bn";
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

  const hasFilters = Boolean(sp.q || sp.category || sp.productType || sp.maxPrice);

  return (
    <div className="bg-gradient-to-b from-slate-50/80 via-white to-white">
      <div className="container mx-auto max-w-6xl px-4 py-10 sm:py-12">
        <PixelTracker eventName="PageView" />

        {/* Catalog Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#44ED90]/50 bg-[#44ED90]/15 px-3 py-1 text-xs font-semibold text-[#0A5A57]">
              <Sparkles className="h-3.5 w-3.5 text-[#0A5A57]" />
              {isBn ? "ডিজিটাল ক্যাটালগ" : "Digital Catalog"}
            </span>
            <h1 className="mt-2.5 text-3xl font-extrabold tracking-tight text-slate-900">
              {t("featured")}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {isBn
                ? "ইনস্ট্যান্ট ডাউনলোডযোগ্য প্রিমিয়াম টেমপ্লেট, কোড ও বান্ডেল খুঁজুন"
                : "Browse instant-download digital templates, toolkits, and curated bundles"}
            </p>
          </div>
          <span className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-xs">
            {products.length} {isBn ? "টি প্রোডাক্ট" : "Products"}
          </span>
        </div>

        {/* Next UI Filter Bar */}
        <form className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600" />
              {isBn ? "ফিল্টার ও সার্চ" : "Filter & Search"}
            </span>
            {hasFilters && (
              <Link
                href={`/${locale}/products`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
              >
                <RotateCcw className="h-3 w-3" />
                {isBn ? "রিসেট করুন" : "Reset"}
              </Link>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                name="q"
                defaultValue={sp.q || ""}
                placeholder={isBn ? "কীওয়ার্ড লিখুন..." : "Keyword..."}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:bg-white"
              />
            </div>
            <input
              name="category"
              defaultValue={sp.category || ""}
              placeholder={isBn ? "ক্যাটাগরি" : "Category"}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:bg-white"
            />
            <select
              name="productType"
              defaultValue={sp.productType || ""}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-medium text-slate-800 outline-none transition focus:border-indigo-500 focus:bg-white"
            >
              <option value="">{isBn ? "সব ধরন" : "All Types"}</option>
              <option value="single">{isBn ? "সিঙ্গেল প্রোডাক্ট" : "Single Product"}</option>
              <option value="bundle">{isBn ? "বান্ডেল ডিল" : "Bundle Deal"}</option>
            </select>
            <input
              name="maxPrice"
              type="number"
              defaultValue={sp.maxPrice || ""}
              placeholder={isBn ? "সর্বোচ্চ মূল্য (৳)" : "Max BDT (৳)"}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:bg-white"
            />
            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#0A5A57] via-[#0E7A6D] to-[#44ED90] px-5 text-sm font-semibold text-white shadow-sm shadow-[#0A5A57]/25 transition hover:from-[#084A47] hover:to-[#36D67D] active:scale-[0.98] [text-shadow:0_1px_1px_rgba(0,0,0,0.2)]"
            >
              {t("applyFilter")}
            </button>
          </div>
        </form>

        {/* Product Grid or Empty State */}
        {products.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-slate-200/80 bg-white p-12 text-center shadow-xs">
            <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <PackageOpen className="h-7 w-7" />
            </span>
            <p className="mt-4 text-base font-bold text-slate-900">{t("noProducts")}</p>
            <p className="mt-1 text-sm text-slate-500">
              {isBn
                ? "অন্য কীওয়ার্ড দিয়ে খুঁজুন অথবা ফিল্টার রিসেট করুন।"
                : "Try a different keyword or clear active filters."}
            </p>
            {hasFilters && (
              <Link
                href={`/${locale}/products`}
                className="mt-5 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {isBn ? "সব প্রোডাক্ট দেখুন" : "View All Products"}
              </Link>
            )}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
