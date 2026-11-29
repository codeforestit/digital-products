import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/account",
          "/en/account",
          "/bn/account",
          "/en/cart",
          "/bn/cart",
          "/en/checkout",
          "/bn/checkout",
          "/en/order-confirmation",
          "/bn/order-confirmation",
          "/en/order-lookup",
          "/bn/order-lookup",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
