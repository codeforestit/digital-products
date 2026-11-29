"use client";

import React, { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import type { ProductDTO } from "@digital-product/shared";
import { CheckCircle2, Clock, Sparkles } from "lucide-react";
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

  return (
    <div className="space-y-12 pb-16">
      {enabledSections.map((sec, idx) => {
        const c = sec.content || {};

        if (sec.type === "countdown") {
          return (
            <div
              key={idx}
              className="bg-amber-500 px-4 py-2.5 text-center text-sm font-bold text-slate-950"
            >
              <span className="inline-flex items-center gap-2">
                <Clock className="h-4 w-4" />
                {(locale === "bn" ? (c.labelBn as string) : (c.label as string)) ||
                  "Limited Flash Offer Ends In:"}{" "}
                <span className="rounded bg-slate-950 px-2 py-0.5 font-mono text-white">
                  {mins}:{secs}
                </span>
              </span>
            </div>
          );
        }

        if (sec.type === "hero") {
          return (
            <section key={idx} className="bg-slate-950 px-4 py-16 text-white">
              <div className="container mx-auto max-w-4xl text-center">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  {(c.badge as string) || "Special Offer"}
                </span>
                <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
                  {(locale === "bn" ? (c.headlineBn as string) : (c.headline as string)) ||
                    targetProduct.title}
                </h1>
                <p className="mt-4 text-lg text-slate-300">
                  {(locale === "bn" ? (c.subheadlineBn as string) : (c.subheadline as string)) ||
                    targetProduct.description}
                </p>
                <div className="mt-8">
                  <Button
                    size="lg"
                    onClick={scrollToCheckout}
                    className="bg-emerald-500 text-slate-950 font-bold hover:bg-emerald-400"
                  >
                    {(c.ctaLabel as string) || `Order Now — ৳${targetProduct.discountPrice ?? targetProduct.price}`}
                  </Button>
                </div>
              </div>
            </section>
          );
        }

        if (sec.type === "benefits" || sec.type === "whats_inside") {
          const items = (c.items as string[]) || [];
          return (
            <section key={idx} className="container mx-auto max-w-4xl px-4">
              <h2 className="text-2xl font-bold text-slate-900">
                {(c.heading as string) || (sec.type === "benefits" ? "Key Benefits" : "What's Included")}
              </h2>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {items.map((text, i) => (
                  <div key={i} className="flex items-start gap-2.5 rounded-lg border bg-white p-4">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                    <span className="text-sm text-slate-700">{text}</span>
                  </div>
                ))}
              </div>
            </section>
          );
        }

        if (sec.type === "testimonials") {
          const reviews = (c.items as Array<{ name: string; quote: string }>) || [];
          return (
            <section key={idx} className="container mx-auto max-w-4xl px-4">
              <h2 className="text-2xl font-bold text-slate-900">
                {(c.heading as string) || "What Buyers Say"}
              </h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {reviews.map((r, i) => (
                  <Card key={i}>
                    <CardContent className="pt-5">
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
          const faqs = (c.items as Array<{ question: string; answer: string }>) || targetProduct.faqs || [];
          return (
            <section key={idx} className="container mx-auto max-w-4xl px-4">
              <h2 className="text-2xl font-bold text-slate-900">FAQ</h2>
              <div className="mt-4 space-y-3">
                {faqs.map((f, i) => (
                  <details key={i} className="rounded-lg border bg-white p-4">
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
              <div className="rounded-xl border-2 border-emerald-600 bg-white p-6 shadow-lg">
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
