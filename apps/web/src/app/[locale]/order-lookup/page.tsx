"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function OrderLookupPage() {
  const t = useTranslations("order");
  const locale = useLocale();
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
    <div className="container mx-auto max-w-md px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle>{t("lookupTitle")}</CardTitle>
          <p className="text-sm text-slate-500">{t("lookupSubtitle")}</p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLookup} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="orderNumber">{t("orderNumber")}</Label>
              <Input
                id="orderNumber"
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="ORD-20261127-XXXXXX"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contact">Email or Phone Number</Label>
              <Input
                id="contact"
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="you@example.com or 017XXXXXXXX"
              />
            </div>
            {error && <p className="text-sm font-medium text-red-600">{error}</p>}
            <Button
              type="submit"
              disabled={loading}
              className="w-full gap-2 bg-emerald-600 hover:bg-emerald-700"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              {t("lookupBtn")}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
