import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { Locale, ProductDTO } from "@digital-product/shared";
import { ExternalLink, FileBox, Layers } from "lucide-react";
import { apiFetch } from "@/lib/api";
import {
  buildAlternates,
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildProductJsonLd,
  getSiteUrl,
} from "@/lib/seo";
import { Badge } from "@/components/ui/badge";
import { PixelTracker } from "@/components/storefront/PixelTracker";
import { ProductDetailActions } from "@/components/storefront/ProductDetailActions";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const typedLocale = (locale === "bn" ? "bn" : "en") as Locale;

  const res = await apiFetch<{ product: ProductDTO }>(`/api/v1/products/${slug}`, {
    next: { revalidate: 60 },
  });
  if (!res.success) return { title: "Product Not Found" };

  const p = res.data.product;
  const title =
    (typedLocale === "bn" ? p.metaTitleBn || p.titleBn : p.metaTitle) || p.title;
  const description =
    (typedLocale === "bn" ? p.metaDescriptionBn || p.descriptionBn : p.metaDescription) ||
    p.description.slice(0, 155);

  return {
    title,
    description,
    alternates: buildAlternates(typedLocale, `/products/${p.slug}`),
    openGraph: {
      title,
      description,
      images: [p.ogImageUrl || p.thumbnailUrl],
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const typedLocale = (locale === "bn" ? "bn" : "en") as Locale;
  const t = await getTranslations({ locale, namespace: "product" });

  const res = await apiFetch<{ product: ProductDTO }>(`/api/v1/products/${slug}`, {
    next: { revalidate: 60 },
  });
  if (!res.success) notFound();

  const product = res.data.product;
  const title = typedLocale === "bn" && product.titleBn ? product.titleBn : product.title;
  const description =
    typedLocale === "bn" && product.descriptionBn ? product.descriptionBn : product.description;
  const hasDiscount =
    product.discountPrice != null && product.discountPrice < product.price;
  const effectivePrice = hasDiscount ? (product.discountPrice as number) : product.price;

  const siteUrl = getSiteUrl();
  const productLd = buildProductJsonLd(product, typedLocale);
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", url: `${siteUrl}/${locale}` },
    { name: product.category, url: `${siteUrl}/${locale}/category/${product.category}` },
    { name: title, url: `${siteUrl}/${locale}/products/${product.slug}` },
  ]);
  const faqLd = buildFaqJsonLd(product.faqs || [], typedLocale);

  return (
    <div className="container mx-auto max-w-6xl px-4 py-10">
      <PixelTracker eventName="ViewContent" productId={product._id} value={effectivePrice} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      {faqLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }}
        />
      )}

      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <img
            src={product.thumbnailUrl}
            alt={
              (typedLocale === "bn" ? product.thumbnailAltBn : product.thumbnailAlt) || title
            }
            className="w-full rounded-xl border bg-white object-cover shadow-sm"
          />
        </div>

        <div className="space-y-5">
          <div className="flex items-center gap-2">
            <Badge variant="outline">{product.category}</Badge>
            {product.productType === "bundle" && (
              <Badge className="bg-indigo-600 text-white">Bundle Deal</Badge>
            )}
          </div>

          <h1 className="text-3xl font-extrabold text-slate-900">{title}</h1>

          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold text-emerald-700">৳{effectivePrice}</span>
            {hasDiscount && (
              <span className="text-lg text-slate-400 line-through">৳{product.price}</span>
            )}
          </div>

          <p className="whitespace-pre-line text-slate-700 leading-relaxed">{description}</p>

          {product.demoUrl && (
            <a
              href={product.demoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
            >
              <ExternalLink className="h-4 w-4" />
              {t("liveDemo")}
            </a>
          )}

          <ProductDetailActions product={product} />

          <div className="rounded-lg border bg-white p-4 text-sm space-y-2">
            <h3 className="flex items-center gap-2 font-semibold text-slate-900">
              <FileBox className="h-4 w-4 text-emerald-600" />
              {t("fileSpecs")}
            </h3>
            <p className="text-slate-600">
              {t("version")}: <strong>{product.version}</strong>
            </p>
            {product.fileSize != null && (
              <p className="text-slate-600">
                {t("fileSize")}: <strong>{(product.fileSize / (1024 * 1024)).toFixed(1)} MB</strong>
              </p>
            )}
          </div>

          {product.productType === "bundle" &&
            Array.isArray((product as unknown as { bundleProductIds?: ProductDTO[] }).bundleProductIds) && (
              <div className="rounded-lg border bg-white p-4">
                <h3 className="flex items-center gap-2 font-semibold text-slate-900">
                  <Layers className="h-4 w-4 text-indigo-600" />
                  {t("includedInBundle")}
                </h3>
                <ul className="mt-2 space-y-1 text-sm text-slate-700">
                  {((product as unknown as { bundleProductIds: ProductDTO[] }).bundleProductIds).map(
                    (child) => (
                      <li key={child._id}>&bull; {child.title}</li>
                    )
                  )}
                </ul>
              </div>
            )}
        </div>
      </div>

      {product.faqs && product.faqs.length > 0 && (
        <section className="mt-12 rounded-xl border bg-white p-6">
          <h2 className="text-xl font-bold text-slate-900">{t("faqTitle")}</h2>
          <div className="mt-4 space-y-3">
            {product.faqs.map((faq, idx) => (
              <details key={idx} className="rounded-md border p-3.5">
                <summary className="cursor-pointer font-semibold text-slate-900">
                  {typedLocale === "bn" && faq.questionBn ? faq.questionBn : faq.question}
                </summary>
                <p className="mt-2 text-sm text-slate-600">
                  {typedLocale === "bn" && faq.answerBn ? faq.answerBn : faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
