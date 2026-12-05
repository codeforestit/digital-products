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
        ? "DigiPerch — বাংলাদেশের প্রিমিয়াম ডিজিটাল প্রোডাক্ট স্টোর"
        : "DigiPerch — Premium Digital Products & Bundles in Bangladesh",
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

      {/* Modern Next UI Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-100 bg-white px-4 py-16">
        <div className="container mx-auto max-w-6xl text-center">
          <span className="animate-badge-float inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 px-4 py-1.5 text-xs font-semibold text-emerald-700 shadow-xs transition-transform duration-300 hover:scale-105">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            {t("hero.badge")}
          </span>
          <h1 className="mx-auto mt-5 max-w-3xl text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            {t("hero.title")}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-500 sm:text-lg">
            {t("hero.subtitle")}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={`/${locale}/products`}>
              <Button size="lg" variant="default" className="px-7">
                {t("hero.ctaPrimary")}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <Link href={`/${locale}/order-lookup`}>
              <Button size="lg" variant="sky" className="px-7">
                {t("hero.ctaSecondary")}
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Pastel Trust Strip (matching Admin Dashboard KPIs) */}
      <section className="container mx-auto max-w-6xl px-4 pt-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-start gap-3 rounded-2xl bg-[#FDF3EA] p-4 shadow-xs">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-amber-600 shadow-xs">
              <Zap className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900">{t("trust.instant")}</p>
              <p className="text-xs text-slate-600">{t("trust.instantDesc")}</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-2xl bg-[#EEF7EE] p-4 shadow-xs">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-emerald-600 shadow-xs">
              <Smartphone className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900">{t("trust.mfs")}</p>
              <p className="text-xs text-slate-600">{t("trust.mfsDesc")}</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-2xl bg-[#EFF4FE] p-4 shadow-xs">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-sky-600 shadow-xs">
              <Lock className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900">{t("trust.secure")}</p>
              <p className="text-xs text-slate-600">{t("trust.secureDesc")}</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-2xl bg-[#ECFDF5] p-4 shadow-xs">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-teal-600 shadow-xs">
              <MessageCircle className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900">{t("trust.support")}</p>
              <p className="text-xs text-slate-600">{t("trust.supportDesc")}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Shop by Category */}
      <section className="container mx-auto max-w-6xl px-4 py-10">
        <h2 className="text-xl font-bold text-slate-900">{t("catalog.shopByCategory")}</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {CATEGORIES.map((cat, idx) => {
            const catPastels = [
              "bg-[#EFF4FE] hover:border-sky-300",
              "bg-[#FDF3EA] hover:border-amber-300",
              "bg-[#ECFDF5] hover:border-emerald-300",
              "bg-[#FDF2F4] hover:border-rose-300",
            ];
            return (
              <Link
                key={cat.slug}
                href={`/${locale}/category/${cat.slug}`}
                className={`rounded-2xl border border-transparent p-4 text-center font-semibold text-slate-800 shadow-xs transition hover:-translate-y-0.5 hover:shadow-sm ${catPastels[idx % 4]}`}
              >
                {locale === "bn" ? cat.labelBn : cat.labelEn}
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Products */}
      <section className="container mx-auto max-w-6xl px-4 pb-16">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-slate-900">{t("catalog.featured")}</h2>
          <Link
            href={`/${locale}/products`}
            className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 transition hover:bg-sky-600 hover:text-white"
          >
            {t("catalog.viewAll")} &rarr;
          </Link>
        </div>

        {products.length === 0 ? (
          <p className="mt-8 rounded-2xl border border-slate-100 bg-white p-8 text-center text-sm text-slate-500 shadow-xs">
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
