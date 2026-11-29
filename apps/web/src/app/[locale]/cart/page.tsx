"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function CartPage() {
  const t = useTranslations("cart");
  const locale = useLocale();
  const { items, removedCount, removeItem, revalidate, subtotal } = useCart();

  useEffect(() => {
    void revalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="container mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-bold text-slate-900">{t("title")}</h1>

      {removedCount > 0 && (
        <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          {t("removedNotice")}
        </div>
      )}

      {items.length === 0 ? (
        <Card className="mt-6">
          <CardContent className="p-8 text-center">
            <p className="text-slate-600">{t("empty")}</p>
            <Link href={`/${locale}/products`} className="mt-4 inline-block">
              <Button className="bg-emerald-600 hover:bg-emerald-700">{t("browse")}</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="mt-6 space-y-4">
          {items.map((item) => {
            const eff =
              item.discountPrice != null && item.discountPrice < item.price
                ? item.discountPrice
                : item.price;
            return (
              <div
                key={item.productId}
                className="flex items-center justify-between gap-4 rounded-lg border bg-white p-4"
              >
                <div className="flex items-center gap-4">
                  <img
                    src={item.thumbnailUrl}
                    alt={item.title}
                    className="h-16 w-24 rounded object-cover"
                  />
                  <div>
                    <Link
                      href={`/${locale}/products/${item.slug}`}
                      className="font-semibold text-slate-900 hover:text-emerald-700"
                    >
                      {locale === "bn" && item.titleBn ? item.titleBn : item.title}
                    </Link>
                    <p className="text-sm font-bold text-emerald-700">৳{eff}</p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removeItem(item.productId)}
                  className="text-red-600 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  {t("remove")}
                </Button>
              </div>
            );
          })}

          <div className="flex items-center justify-between rounded-lg border bg-white p-5">
            <span className="text-lg font-bold text-slate-900">
              {t("subtotal")}: ৳{subtotal}
            </span>
            <Link href={`/${locale}/checkout`}>
              <Button size="lg" className="bg-emerald-600 hover:bg-emerald-700">
                {t("proceedCheckout")}
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
