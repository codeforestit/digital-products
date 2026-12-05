"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Hash, Loader2, Mail, PackageSearch, Search, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function OrderLookupPage() {
  const t = useTranslations("order");
  const locale = useLocale();
  const isBn = locale === "bn";
  const router = useRouter();

  const [orderNumber, setOrderNumber] = useState("");
  const [contact, setContact] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/orders/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber: orderNumber.trim(), contact: contact.trim() }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { orderNumber: string; orderAccessToken: string };
        error?: { message: string };
      };
      if (json.success && json.data) {
        router.push(
          `/${locale}/order-confirmation/${json.data.orderNumber}?accessToken=${encodeURIComponent(
            json.data.orderAccessToken
          )}`
        );
      } else {
        setError(json.error?.message || "Order not found");
      }
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[70vh] bg-gradient-to-b from-indigo-50/40 via-white to-white px-4 py-12 sm:py-16">
      <div className="container mx-auto max-w-md">
        <Card className="rounded-3xl border-slate-200/80 shadow-lg shadow-slate-200/50">
          <CardHeader className="pb-4 text-center">
            <span className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25">
              <PackageSearch className="h-6 w-6" />
            </span>
            <CardTitle className="text-2xl font-extrabold tracking-tight text-slate-900">
              {t("lookupTitle")}
            </CardTitle>
            <p className="mt-1 text-sm text-slate-500">{t("lookupSubtitle")}</p>
          </CardHeader>
          <CardContent className="space-y-5">
            <form onSubmit={handleLookup} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="orderNumber">{t("orderNumber")}</Label>
                <div className="relative">
                  <Hash className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="orderNumber"
                    required
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    placeholder="ORD-20261127-XXXXXX"
                    className="pl-9 font-mono"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contact">
                  {isBn ? "ইমেইল অথবা ফোন নম্বর" : "Email or Phone Number"}
                </Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="contact"
                    required
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="you@example.com or 017XXXXXXXX"
                    className="pl-9"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {error}
                </div>
              )}

              <Button type="submit" disabled={loading} className="h-11 w-full gap-2">
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                {t("lookupBtn")}
              </Button>
            </form>

            <div className="flex items-start gap-2.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs text-slate-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <p>
                {isBn
                  ? "অর্ডার অনুমোদিত হওয়ার সাথে সাথেই এখান থেকে আপনার ডাউনলোড লিংক ও রিসিট দেখতে পারবেন।"
                  : "Once your payment is verified, your instant download links and invoice are unlocked here."}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
