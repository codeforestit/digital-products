"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import type { ProductDTO } from "@digital-product/shared";
import { ShoppingCart, Zap } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";

export function ProductCard({ product }: { product: ProductDTO }) {
  const t = useTranslations("catalog");
  const locale = useLocale();
  const router = useRouter();
  const { addItem } = useCart();

  const title = locale === "bn" && product.titleBn ? product.titleBn : product.title;
  const alt =
    locale === "bn" && product.thumbnailAltBn
      ? product.thumbnailAltBn
      : product.thumbnailAlt || title;

  const hasDiscount =
    product.discountPrice != null && product.discountPrice < product.price;
  const effectivePrice = hasDiscount ? (product.discountPrice as number) : product.price;

  const cartPayload = {
    productId: product._id,
    title: product.title,
    titleBn: product.titleBn,
    slug: product.slug,
    price: product.price,
    discountPrice: product.discountPrice,
    productType: product.productType,
    thumbnailUrl: product.thumbnailUrl,
  };

  const handleBuyNow = () => {
    addItem(cartPayload);
    router.push(`/${locale}/checkout`);
  };

  return (
    <Card className="group flex flex-col overflow-hidden rounded-2xl border-slate-100 bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <Link href={`/${locale}/products/${product.slug}`} className="relative aspect-[16/10] overflow-hidden bg-slate-100">
        <img
          src={product.thumbnailUrl}
          alt={alt}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute left-2.5 top-2.5 flex gap-1.5">
          {product.productType === "bundle" && (
            <Badge variant="default" className="shadow-xs">{t("bundleBadge")}</Badge>
          )}
          {hasDiscount && (
            <Badge variant="success" className="shadow-xs">
              {t("discountBadge")} {Math.round(((product.price - effectivePrice) / product.price) * 100)}%
            </Badge>
          )}
        </div>
      </Link>

      <CardContent className="flex flex-1 flex-col p-4">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
          {product.category}
        </span>
        <Link href={`/${locale}/products/${product.slug}`}>
          <h3 className="mt-1 line-clamp-2 font-semibold text-slate-900 transition group-hover:text-indigo-600">
            {title}
          </h3>
        </Link>
        <div className="mt-auto flex items-baseline gap-2 pt-3">
          <span className="text-lg font-extrabold text-slate-900">৳{effectivePrice}</span>
          {hasDiscount && (
            <span className="text-sm text-slate-400 line-through">৳{product.price}</span>
          )}
        </div>
      </CardContent>

      <CardFooter className="grid grid-cols-2 gap-2 p-4 pt-0">
        <Button
          variant="sky"
          size="sm"
          onClick={() => addItem(cartPayload)}
          className="w-full gap-1"
        >
          <ShoppingCart className="h-3.5 w-3.5" />
          {t("addToCart")}
        </Button>
        <Button
          variant="default"
          size="sm"
          onClick={handleBuyNow}
          className="w-full gap-1"
        >
          <Zap className="h-3.5 w-3.5" />
          {t("buyNow")}
        </Button>
      </CardFooter>
    </Card>
  );
}
