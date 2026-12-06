"use client";

import React, { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import type { ProductDTO } from "@digital-product/shared";
import { ArrowRight, CheckCircle2, Clock, Sparkles, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CheckoutForm } from "./CheckoutForm";

export interface LandingSection {
  type: "hero" | "countdown" | "benefits" | "whats_inside" | "testimonials" | "faq" | "express_checkout";
  order: number;
  isEnabled: boolean;
  content: Record<string, unknown>;
}

interface LandingPageRendererProps {
  landingPageId: string;
  targetProduct: ProductDTO;
  autoCouponCode?: string | null;
  sections: LandingSection[];
}

const PASTEL_CARDS = [
  "bg-[#FDF3EA]",
  "bg-[#EEF7EE]",
  "bg-[#EFF4FE]",
  "bg-[#ECFDF5]",
];

export function LandingPageRenderer({
  landingPageId,
  targetProduct,
  autoCouponCode,
  sections,
}: LandingPageRendererProps) {
  const locale = useLocale();
  const [secondsLeft, setSecondsLeft] = useState(3600);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const enabledSections = [...sections]
    .filter((s) => s.isEnabled)
    .sort((a, b) => a.order - b.order);

  const scrollToCheckout = () => {
    document.getElementById("express-checkout")?.scrollIntoView({ behavior: "smooth" });
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");
  const effectivePrice = targetProduct.discountPrice ?? targetProduct.price;

  return (
    <div className="min-h-screen bg-[#FAFAFA] space-y-12 pb-20">
      {enabledSections.map((sec, idx) => {
        const c = sec.content || {};

        if (sec.type === "countdown") {
          return (
            <div
              key={idx}
              className="bg-[#111315] px-4 py-2.5 text-center text-sm font-semibold text-white"
            >
              <span className="inline-flex flex-wrap items-center justify-center gap-2">
                <Clock className="h-4 w-4 text-amber-400" />
                <span>
                  {(locale === "bn" ? (c.labelBn as string) : (c.label as string)) ||
                    "Limited Flash Offer Ends In:"}
                </span>
                <span className="rounded-md bg-gradient-to-r from-[#0A5A57] to-[#44ED90] px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                  {mins}:{secs}
                </span>
              </span>
            </div>
          );
        }

        if (sec.type === "hero") {
          const logoUrl = (c.logoUrl as string) || "";
          const heroImageUrl = (c.heroImageUrl as string) || targetProduct.thumbnailUrl;
          const headlineText =
            (locale === "bn" ? (c.headlineBn as string) : (c.headline as string)) ||
            (c.headline as string) ||
            targetProduct.title;
          const subheadlineText =
            (locale === "bn" ? (c.subheadlineBn as string) : (c.subheadline as string)) ||
            (c.subheadline as string) ||
            targetProduct.description;

          return (
            <section
              key={idx}
              className="border-b border-slate-100 bg-white px-4 py-12 sm:py-16"
            >
              <div className="container mx-auto max-w-6xl">
                {logoUrl && (
                  <div className="mb-8 flex justify-center lg:justify-start">
                    <img
                      src={logoUrl}
                      alt="Brand Logo"
                      className="h-11 w-auto rounded-lg object-contain"
                    />
                  </div>
                )}

                <div className="grid items-center gap-10 lg:grid-cols-2">
                  <div className="text-center lg:text-left">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#44ED90]/60 bg-[#44ED90]/15 px-3.5 py-1 text-xs font-semibold text-[#0A5A57]">
                      <Sparkles className="h-3.5 w-3.5" />
                      {(c.badge as string) || "Special Offer"}
                    </span>
                    <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
                      {headlineText}
                    </h1>
                    <p className="mt-4 text-base leading-relaxed text-slate-500 sm:text-lg">
                      {subheadlineText}
                    </p>

                    <div className="mt-7 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
                      <Button
                        size="lg"
                        variant="default"
                        onClick={scrollToCheckout}
                        className="px-7 text-base"
                      >
                        {(c.ctaLabel as string) || `Order Now — ৳${effectivePrice}`}
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                      {autoCouponCode && (
                        <span className="rounded-lg border border-[#44ED90]/60 bg-[#44ED90]/15 px-3 py-2 text-xs font-semibold text-[#0A5A57]">
                          Coupon {autoCouponCode} Auto-Applied
                        </span>
                      )}
                    </div>
                  </div>

                  {heroImageUrl && (
                    <div className="overflow-hidden rounded-2xl border border-slate-100 bg-slate-50 p-2 shadow-lg">
                      <img
                        src={heroImageUrl}
                        alt={headlineText}
                        className="aspect-[16/10] w-full rounded-xl object-cover"
                      />
                    </div>
                  )}
                </div>
              </div>
            </section>
          );
        }

        if (sec.type === "benefits" || sec.type === "whats_inside") {
          const items = (c.items as string[]) || [];
          if (items.length === 0) return null;
          return (
            <section key={idx} className="container mx-auto max-w-5xl px-4">
              <h2 className="text-center text-2xl font-bold text-slate-900 sm:text-left">
                {(c.heading as string) ||
                  (sec.type === "benefits" ? "Key Benefits" : "What's Included")}
              </h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {items.map((text, i) => (
                  <div
                    key={i}
                    className={`flex items-start gap-3 rounded-2xl p-4 shadow-xs ${PASTEL_CARDS[i % 4]}`}
                  >
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-indigo-600 shadow-xs">
                      <CheckCircle2 className="h-4 w-4" />
                    </span>
                    <span className="pt-1 text-sm font-medium text-slate-800">{text}</span>
                  </div>
                ))}
              </div>
            </section>
          );
        }

        if (sec.type === "testimonials") {
          const reviews = (c.items as Array<{ name: string; quote: string }>) || [];
          if (reviews.length === 0) return null;
          return (
            <section key={idx} className="container mx-auto max-w-5xl px-4">
              <h2 className="text-2xl font-bold text-slate-900">
                {(c.heading as string) || "What Buyers Say"}
              </h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {reviews.map((r, i) => (
                  <Card key={i} className="rounded-2xl border-slate-100 shadow-xs">
                    <CardContent className="pt-5">
                      <div className="mb-2 flex gap-0.5 text-amber-400">
                        {[0, 1, 2, 3, 4].map((n) => (
                          <Star key={n} className="h-3.5 w-3.5 fill-current" />
                        ))}
                      </div>
                      <p className="text-sm italic text-slate-600">&ldquo;{r.quote}&rdquo;</p>
                      <p className="mt-3 text-xs font-bold text-slate-900">&mdash; {r.name}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          );
        }

        if (sec.type === "faq") {
          const faqs =
            (c.items as Array<{ question: string; answer: string }>) || targetProduct.faqs || [];
          if (faqs.length === 0) return null;
          return (
            <section key={idx} className="container mx-auto max-w-5xl px-4">
              <h2 className="text-2xl font-bold text-slate-900">FAQ</h2>
              <div className="mt-4 space-y-3">
                {faqs.map((f, i) => (
                  <details
                    key={i}
                    className="rounded-2xl border border-slate-100 bg-white p-4 shadow-xs"
                  >
                    <summary className="cursor-pointer font-semibold text-slate-900">
                      {f.question}
                    </summary>
                    <p className="mt-2 text-sm text-slate-600">{f.answer}</p>
                  </details>
                ))}
              </div>
            </section>
          );
        }

        if (sec.type === "express_checkout") {
          return (
            <section key={idx} id="express-checkout" className="container mx-auto max-w-2xl px-4">
              <div className="rounded-2xl border-2 border-indigo-500 bg-white p-6 shadow-xl sm:p-8">
                <h2 className="mb-4 text-center text-2xl font-bold text-slate-900">
                  {(c.heading as string) || "Express 1-Page Checkout"}
                </h2>
                <CheckoutForm
                  items={[
                    {
                      productId: targetProduct._id,
                      title: targetProduct.title,
                      titleBn: targetProduct.titleBn,
                      price: targetProduct.price,
                      discountPrice: targetProduct.discountPrice,
                    },
                  ]}
                  initialCouponCode={autoCouponCode}
                  landingPageId={landingPageId}
                />
              </div>
            </section>
          );
        }

        return null;
      })}
    </div>
  );
}
