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
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const typedLocale = (locale === "bn" ? "bn" : "en") as Locale;
  return {
    title: `${slug} — DigitalGoods BD`,
    description: `Browse verified ${slug} digital products in Bangladesh with instant bKash/Nagad delivery.`,
    alternates: buildAlternates(typedLocale, `/category/${slug}`),
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const t = await getTranslations({ locale, namespace: "catalog" });

  let products: ProductDTO[] = [];
  try {
    const res = await apiFetch<{ items: ProductDTO[] }>(
      `/api/v1/products?locale=${locale}&category=${encodeURIComponent(slug)}&limit=24`,
      { next: { revalidate: 60 } }
    );
    if (res.success) products = res.data.items;
  } catch {
    // Graceful empty state
  }

  return (
    <div className="container mx-auto max-w-6xl px-4 py-10">
      <PixelTracker eventName="PageView" />
      <h1 className="text-3xl font-bold capitalize text-slate-900">{slug.replace(/-/g, " ")}</h1>

      {products.length === 0 ? (
        <p className="mt-8 rounded-lg border bg-white p-8 text-center text-sm text-slate-500">
          {t("noProducts")}
        </p>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product._id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
