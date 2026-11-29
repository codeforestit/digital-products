"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import type { ProductDTO } from "@digital-product/shared";
import { ShoppingCart, Zap } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { Button } from "@/components/ui/button";

export function ProductDetailActions({ product }: { product: ProductDTO }) {
  const t = useTranslations("catalog");
  const locale = useLocale();
  const router = useRouter();
  const { addItem } = useCart();

  const payload = {
    productId: product._id,
    title: product.title,
    titleBn: product.titleBn,
    slug: product.slug,
    price: product.price,
    discountPrice: product.discountPrice,
    productType: product.productType,
    thumbnailUrl: product.thumbnailUrl,
  };

  return (
    <div className="flex flex-wrap gap-3 pt-2">
      <Button
        size="lg"
        variant="outline"
        onClick={() => addItem(payload)}
        className="flex-1 gap-2"
      >
        <ShoppingCart className="h-4 w-4" />
        {t("addToCart")}
      </Button>
      <Button
        size="lg"
        onClick={() => {
          addItem(payload);
          router.push(`/${locale}/checkout`);
        }}
        className="flex-1 gap-2 bg-emerald-600 hover:bg-emerald-700"
      >
        <Zap className="h-4 w-4" />
        {t("buyNow")}
      </Button>
    </div>
  );
}
