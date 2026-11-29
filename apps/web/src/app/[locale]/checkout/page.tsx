"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useCart } from "@/lib/cart-context";
import { CheckoutForm } from "@/components/storefront/CheckoutForm";
import { Button } from "@/components/ui/button";

export default function CheckoutPage() {
  const t = useTranslations("checkout");
  const cartT = useTranslations("cart");
  const locale = useLocale();
  const { items, revalidate, clearCart } = useCart();

  useEffect(() => {
    void revalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="container mx-auto max-w-3xl px-4 py-10">
      <h1 className="mb-6 text-3xl font-bold text-slate-900">{t("title")}</h1>

      {items.length === 0 ? (
        <div className="rounded-lg border bg-white p-8 text-center">
          <p className="text-slate-600">{cartT("empty")}</p>
          <Link href={`/${locale}/products`} className="mt-4 inline-block">
            <Button className="bg-emerald-600 hover:bg-emerald-700">{cartT("browse")}</Button>
          </Link>
        </div>
      ) : (
        <CheckoutForm
          items={items.map((i) => ({
            productId: i.productId,
            title: i.title,
            titleBn: i.titleBn,
            price: i.price,
            discountPrice: i.discountPrice,
          }))}
          onOrderSuccess={clearCart}
        />
      )}
    </div>
  );
}
