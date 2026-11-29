import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { Locale, ProductDTO } from "@digital-product/shared";
import { ArrowRight, Lock, MessageCircle, Smartphone, Zap } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { buildAlternates } from "@/lib/seo";
import { Button } from "@/components/ui/button";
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
    title:
      typedLocale === "bn"
        ? "DigitalGoods BD — বাংলাদেশের প্রিমিয়াম ডিজিটাল প্রোডাক্ট স্টোর"
        : "DigitalGoods BD — Premium Digital Products & Bundles in Bangladesh",
    description:
      "Instant digital product delivery in Bangladesh via bKash, Nagad, Rocket & UddoktaPay.",
    alternates: buildAlternates(typedLocale, "/"),
  };
}

const CATEGORIES = [
  { slug: "templates", labelEn: "Templates", labelBn: "টেমপ্লেট" },
  { slug: "ebooks", labelEn: "eBooks & Guides", labelBn: "ইবুক ও গাইড" },
  { slug: "software", labelEn: "Software & Tools", labelBn: "সফটওয়্যার ও টুলস" },
  { slug: "marketing", labelEn: "Marketing Packs", labelBn: "মার্কেটিং প্যাক" },
];

export default async function StorefrontHomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale });

  let products: ProductDTO[] = [];
  try {
    const res = await apiFetch<{ items: ProductDTO[] }>(
      `/api/v1/products?locale=${locale}&limit=8`,
      { next: { revalidate: 60 } }
    );
    if (res.success) {
      products = res.data.items;
    }
  } catch {
    // Graceful empty state if API is offline
  }

  return (
    <div>
      <PixelTracker eventName="PageView" />

      {/* Hero Section */}
      <section className="bg-slate-950 px-4 py-16 text-white">
        <div className="container mx-auto max-w-6xl text-center">
          <span className="inline-block rounded-full bg-emerald-500/20 px-3.5 py-1 text-xs font-semibold text-emerald-300">
            {t("hero.badge")}
          </span>
          <h1 className="mx-auto mt-4 max-w-3xl text-3xl font-extrabold tracking-tight sm:text-5xl">
            {t("hero.title")}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-300 sm:text-lg">
            {t("hero.subtitle")}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={`/${locale}/products`}>
              <Button size="lg" className="bg-emerald-500 font-bold text-slate-950 hover:bg-emerald-400">
                {t("hero.ctaPrimary")}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <Link href={`/${locale}/order-lookup`}>
              <Button size="lg" variant="outline" className="border-slate-700 bg-transparent text-white hover:bg-slate-800">
                {t("hero.ctaSecondary")}
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Trust Strip */}
      <section className="border-b bg-white px-4 py-6">
        <div className="container mx-auto grid max-w-6xl grid-cols-2 gap-4 md:grid-cols-4">
          <div className="flex items-start gap-3">
            <Zap className="h-6 w-6 shrink-0 text-emerald-600" />
            <div>
              <p className="text-sm font-bold text-slate-900">{t("trust.instant")}</p>
              <p className="text-xs text-slate-500">{t("trust.instantDesc")}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Smartphone className="h-6 w-6 shrink-0 text-emerald-600" />
            <div>
              <p className="text-sm font-bold text-slate-900">{t("trust.mfs")}</p>
              <p className="text-xs text-slate-500">{t("trust.mfsDesc")}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Lock className="h-6 w-6 shrink-0 text-emerald-600" />
            <div>
              <p className="text-sm font-bold text-slate-900">{t("trust.secure")}</p>
              <p className="text-xs text-slate-500">{t("trust.secureDesc")}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <MessageCircle className="h-6 w-6 shrink-0 text-emerald-600" />
            <div>
              <p className="text-sm font-bold text-slate-900">{t("trust.support")}</p>
              <p className="text-xs text-slate-500">{t("trust.supportDesc")}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Shop by Category */}
      <section className="container mx-auto max-w-6xl px-4 py-10">
        <h2 className="text-xl font-bold text-slate-900">{t("catalog.shopByCategory")}</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.slug}
              href={`/${locale}/category/${cat.slug}`}
              className="rounded-lg border bg-white p-4 text-center font-semibold text-slate-800 shadow-sm transition hover:border-emerald-500 hover:text-emerald-700"
            >
              {locale === "bn" ? cat.labelBn : cat.labelEn}
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Products */}
      <section className="container mx-auto max-w-6xl px-4 pb-16">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-slate-900">{t("catalog.featured")}</h2>
          <Link href={`/${locale}/products`} className="text-sm font-semibold text-emerald-700 hover:underline">
            {t("catalog.viewAll")} &rarr;
          </Link>
        </div>

        {products.length === 0 ? (
          <p className="mt-8 rounded-lg border bg-white p-8 text-center text-sm text-slate-500">
            {t("catalog.noProducts")}
          </p>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
