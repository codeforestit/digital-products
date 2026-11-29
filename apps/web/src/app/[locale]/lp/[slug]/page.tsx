import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Locale, ProductDTO } from "@digital-product/shared";
import { apiFetch } from "@/lib/api";
import { buildAlternates } from "@/lib/seo";
import { PixelTracker } from "@/components/storefront/PixelTracker";
import {
  LandingPageRenderer,
  type LandingSection,
} from "@/components/storefront/LandingPageRenderer";

interface LandingPageResponse {
  landingPage: {
    _id: string;
    title: string;
    titleBn?: string;
    slug: string;
    autoCouponCode?: string | null;
    sections: LandingSection[];
    hideHeaderFooter: boolean;
    metaTitle?: string;
    metaTitleBn?: string;
    metaDescription?: string;
    metaDescriptionBn?: string;
    ogImageUrl?: string;
    noIndex: boolean;
    targetProduct: ProductDTO | null;
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const typedLocale = (locale === "bn" ? "bn" : "en") as Locale;

  const res = await apiFetch<LandingPageResponse>(`/api/v1/landing-pages/${slug}`, {
    next: { revalidate: 60 },
  });
  if (!res.success) return { title: "Offer Not Found" };

  const lp = res.data.landingPage;
  const title =
    (typedLocale === "bn" ? lp.metaTitleBn || lp.titleBn : lp.metaTitle) || lp.title;
  const description =
    (typedLocale === "bn" ? lp.metaDescriptionBn : lp.metaDescription) || lp.title;

  return {
    title,
    description,
    alternates: buildAlternates(typedLocale, `/lp/${lp.slug}`),
    ...(lp.noIndex ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      title,
      description,
      ...(lp.ogImageUrl ? { images: [lp.ogImageUrl] } : {}),
    },
  };
}

export default async function SalesLandingPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { slug } = await params;
  const res = await apiFetch<LandingPageResponse>(`/api/v1/landing-pages/${slug}`, {
    next: { revalidate: 60 },
  });

  if (!res.success || !res.data.landingPage.targetProduct) {
    notFound();
  }

  const lp = res.data.landingPage;
  const target = lp.targetProduct!;
  const effectivePrice =
    target.discountPrice != null && target.discountPrice < target.price
      ? target.discountPrice
      : target.price;

  return (
    <div className={lp.hideHeaderFooter ? "fixed inset-0 z-40 overflow-y-auto bg-slate-50" : ""}>
      <PixelTracker
        eventName="ViewContent"
        productId={target._id}
        landingPageId={lp._id}
        value={effectivePrice}
      />
      <LandingPageRenderer
        landingPageId={lp._id}
        targetProduct={target}
        autoCouponCode={lp.autoCouponCode}
        sections={lp.sections}
      />
    </div>
  );
}
