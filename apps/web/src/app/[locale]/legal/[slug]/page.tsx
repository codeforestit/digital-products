import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Locale } from "@digital-product/shared";
import { buildAlternates } from "@/lib/seo";

const LEGAL_PAGES: Record<
  string,
  { titleEn: string; titleBn: string; bodyEn: string; bodyBn: string }
> = {
  terms: {
    titleEn: "Terms & Conditions",
    titleBn: "শর্তাবলী",
    bodyEn:
      "All digital products sold on DigitalGoods BD are licensed for personal or commercial use as specified on each product page. Redistribution, reselling, or sharing of private download links is strictly prohibited.",
    bodyBn:
      "DigitalGoods BD-তে বিক্রি হওয়া সব ডিজিটাল প্রোডাক্ট নির্ধারিত লাইসেন্স অনুযায়ী ব্যবহারযোগ্য। প্রাইভেট ডাউনলোড লিংক শেয়ার বা পুনর্বিক্রয় সম্পূর্ণ নিষিদ্ধ।",
  },
  privacy: {
    titleEn: "Privacy Policy",
    titleBn: "গোপনীয়তা নীতি",
    bodyEn:
      "We collect your name, email, and phone/WhatsApp number solely to fulfill orders, verify MFS payments, and deliver secure download links. First-party session cookies are used for site functionality and ad attribution.",
    bodyBn:
      "আমরা শুধুমাত্র অর্ডার সম্পন্ন, MFS পেমেন্ট ভেরিফিকেশন এবং নিরাপদ ডাউনলোড লিংক পাঠানোর জন্য আপনার নাম, ইমেইল এবং ফোন নম্বর সংগ্রহ করি।",
  },
  refund: {
    titleEn: "Refund & Cancellation Policy",
    titleBn: "রিফান্ড ও বাতিল নীতি",
    bodyEn:
      "Due to the nature of downloadable digital products, refunds are only issued if the file is corrupted or undeliverable and our support team cannot resolve the issue within 48 hours. Approved refunds automatically revoke download access.",
    bodyBn:
      "ডিজিটাল প্রোডাক্ট হওয়ার কারণে ডাউনলোডের পর সাধারণত রিফান্ড প্রযোজ্য নয়। তবে ফাইল নষ্ট থাকলে বা ৪৮ ঘণ্টার মধ্যে সমাধান না হলে রিফান্ড দেওয়া হবে।",
  },
  contact: {
    titleEn: "Contact Us",
    titleBn: "যোগাযোগ করুন",
    bodyEn:
      "Need help with an order or MFS payment? Reach us directly via the floating WhatsApp button at the bottom-right corner or email support@digitalgoods.bd.",
    bodyBn:
      "অর্ডার বা পেমেন্ট সংক্রান্ত যেকোনো সহায়তার জন্য ডানদিকের নিচে থাকা WhatsApp বাটনে মেসেজ দিন অথবা support@digitalgoods.bd-এ ইমেইল করুন।",
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const page = LEGAL_PAGES[slug];
  if (!page) return { title: "Not Found" };
  const typedLocale = (locale === "bn" ? "bn" : "en") as Locale;
  return {
    title: `${typedLocale === "bn" ? page.titleBn : page.titleEn} — DigitalGoods BD`,
    alternates: buildAlternates(typedLocale, `/legal/${slug}`),
  };
}

export default async function LegalPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const page = LEGAL_PAGES[slug];
  if (!page) notFound();

  return (
    <div className="container mx-auto max-w-3xl px-4 py-12">
      <div className="rounded-xl border bg-white p-8 shadow-sm">
        <h1 className="text-3xl font-bold text-slate-900">
          {locale === "bn" ? page.titleBn : page.titleEn}
        </h1>
        <p className="mt-4 leading-relaxed text-slate-700">
          {locale === "bn" ? page.bodyBn : page.bodyEn}
        </p>
      </div>
    </div>
  );
}
