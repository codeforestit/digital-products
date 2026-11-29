import { describe, it, expect } from "vitest";
import { cn } from "../lib/utils";
import { buildAlternates, buildFaqJsonLd, buildProductJsonLd } from "../lib/seo";
import { generateEventId } from "../lib/pixel";
import { USER_ROLES, PAYMENT_METHODS, type ProductDTO } from "@digital-product/shared";

describe("Web App, SEO Helpers & Shared Integration", () => {
  it("should merge class names with cn() utility", () => {
    const result = cn("px-2 py-1", "bg-blue-500", { "text-white": true });
    expect(result).toContain("px-2");
    expect(result).toContain("bg-blue-500");
    expect(result).toContain("text-white");
  });

  it("should access roles and payment methods from shared", () => {
    expect(USER_ROLES.SUPER_ADMIN).toBe("super_admin");
    expect(PAYMENT_METHODS.UDDOKTAPAY).toBe("uddoktapay");
    expect(PAYMENT_METHODS.BKASH).toBe("bkash");
  });

  it("should build bilingual hreflang alternates and canonical URLs", () => {
    const alt = buildAlternates("bn", "/products/ui-kit") as {
      canonical: string;
      languages: Record<string, string>;
    };
    expect(alt.canonical).toContain("/bn/products/ui-kit");
    expect(alt.languages.en).toContain("/en/products/ui-kit");
    expect(alt.languages.bn).toContain("/bn/products/ui-kit");
    expect(alt.languages["x-default"]).toContain("/en/products/ui-kit");
  });

  it("should build Product and FAQPage JSON-LD in BDT", () => {
    const product: ProductDTO = {
      _id: "p1",
      title: "SaaS Kit",
      titleBn: "সাস কিট",
      slug: "saas-kit",
      description: "Full Next.js kit",
      productType: "single",
      price: 1500,
      discountPrice: 999,
      category: "templates",
      tags: [],
      version: "1.0",
      thumbnailUrl: "https://cdn.test.local/1.webp",
      galleryUrls: [],
      faqs: [{ question: "How to pay?", answer: "Use bKash or Nagad." }],
      isActive: true,
      createdAt: "",
      updatedAt: "",
    };

    const ld = buildProductJsonLd(product, "bn");
    expect(ld.name).toBe("সাস কিট");
    expect(ld.offers.priceCurrency).toBe("BDT");
    expect(ld.offers.price).toBe(999);

    const faqLd = buildFaqJsonLd(product.faqs, "en");
    expect(faqLd?.["@type"]).toBe("FAQPage");
    expect(faqLd?.mainEntity).toHaveLength(1);
  });

  it("should generate unique event_id strings for Pixel/CAPI deduplication", () => {
    const id1 = generateEventId();
    const id2 = generateEventId();
    expect(id1).toBeTruthy();
    expect(id1).not.toBe(id2);
  });
});
