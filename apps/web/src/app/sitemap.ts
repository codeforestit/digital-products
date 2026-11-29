import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";
import { getApiBaseUrl } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const apiBase = getApiBaseUrl();
  const entries: MetadataRoute.Sitemap = [];

  for (const locale of ["en", "bn"]) {
    entries.push({
      url: `${siteUrl}/${locale}`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1.0,
    });
    entries.push({
      url: `${siteUrl}/${locale}/products`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    });
  }

  try {
    const [prodRes, lpRes] = await Promise.all([
      fetch(`${apiBase}/api/v1/products?limit=50`, { cache: "no-store" }),
      fetch(`${apiBase}/api/v1/landing-pages`, { cache: "no-store" }),
    ]);

    if (prodRes.ok) {
      const prodJson = (await prodRes.json()) as {
        data?: { items?: Array<{ slug: string; updatedAt?: string }> };
      };
      for (const p of prodJson.data?.items ?? []) {
        for (const locale of ["en", "bn"]) {
          entries.push({
            url: `${siteUrl}/${locale}/products/${p.slug}`,
            lastModified: p.updatedAt ? new Date(p.updatedAt) : new Date(),
            changeFrequency: "weekly",
            priority: 0.8,
          });
        }
      }
    }

    if (lpRes.ok) {
      const lpJson = (await lpRes.json()) as {
        data?: { items?: Array<{ slug: string; updatedAt?: string }> };
      };
      for (const lp of lpJson.data?.items ?? []) {
        for (const locale of ["en", "bn"]) {
          entries.push({
            url: `${siteUrl}/${locale}/lp/${lp.slug}`,
            lastModified: lp.updatedAt ? new Date(lp.updatedAt) : new Date(),
            changeFrequency: "weekly",
            priority: 0.7,
          });
        }
      }
    }
  } catch {
    // Return static entries if API is unreachable during build
  }

  return entries;
}
