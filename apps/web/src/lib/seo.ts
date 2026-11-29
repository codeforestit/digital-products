import type { Metadata } from "next";
import type { Locale, ProductDTO } from "@digital-product/shared";

export function getSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "https://digitalgoods.bd").replace(/\/$/, "");
}

export function buildAlternates(locale: Locale, pathWithoutLocale: string): Metadata["alternates"] {
  const base = getSiteUrl();
  const cleanPath = pathWithoutLocale.startsWith("/") ? pathWithoutLocale : `/${pathWithoutLocale}`;
  const suffix = cleanPath === "/" ? "" : cleanPath;

  return {
    canonical: `${base}/${locale}${suffix}`,
    languages: {
      en: `${base}/en${suffix}`,
      bn: `${base}/bn${suffix}`,
      "x-default": `${base}/en${suffix}`,
    },
  };
}

export function buildProductJsonLd(product: ProductDTO, locale: Locale) {
  const base = getSiteUrl();
  const effectivePrice =
    product.discountPrice != null && product.discountPrice < product.price
      ? product.discountPrice
      : product.price;

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: locale === "bn" && product.titleBn ? product.titleBn : product.title,
    description:
      locale === "bn" && product.descriptionBn ? product.descriptionBn : product.description,
    image: [product.thumbnailUrl, ...(product.galleryUrls || [])],
    sku: product._id,
    offers: {
      "@type": "Offer",
      url: `${base}/${locale}/products/${product.slug}`,
      priceCurrency: "BDT",
      price: effectivePrice,
      availability: "https://schema.org/InStock",
    },
  };
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; url: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function buildFaqJsonLd(
  faqs: Array<{ question: string; questionBn?: string; answer: string; answerBn?: string }>,
  locale: Locale
) {
  if (!faqs || faqs.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: locale === "bn" && f.questionBn ? f.questionBn : f.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: locale === "bn" && f.answerBn ? f.answerBn : f.answer,
      },
    })),
  };
}
