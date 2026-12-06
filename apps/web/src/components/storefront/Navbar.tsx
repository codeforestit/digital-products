"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import { ShoppingCart, Search, Globe, PackageSearch, User } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function Navbar() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const { items } = useCart();
  const [search, setSearch] = useState("");

  const otherLocale = locale === "en" ? "bn" : "en";
  const switchedPath = pathname.replace(/^\/(en|bn)(?=\/|$)/, `/${otherLocale}`) || `/${otherLocale}`;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = search.trim();
    router.push(`/${locale}/products${q ? `?q=${encodeURIComponent(q)}` : ""}`);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/95 backdrop-blur-md">
      <div className="container mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4">
        <Link href={`/${locale}`} className="flex items-center gap-2 font-bold text-slate-900">
          <img
            src="/images/digiperch-icon.png"
            alt="DigiPerch"
            className="h-9 w-9 shrink-0 object-contain"
          />
          <span className="hidden text-lg font-extrabold tracking-tight sm:inline">
            <span className="text-[#0A5A57]">Digi</span>
            <span className="text-[#169C6B]">Perch</span>
          </span>
        </Link>

        <form onSubmit={handleSearch} className="hidden max-w-md flex-1 items-center gap-2 md:flex">
          <div className="relative w-full">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="pr-10"
            />
            <button
              type="submit"
              aria-label="Search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>
        </form>

        <nav className="flex items-center gap-2 sm:gap-3">
          <Link
            href={`/${locale}/products`}
            className="hidden text-sm font-medium text-slate-600 hover:text-slate-900 lg:inline"
          >
            {t("catalog")}
          </Link>
          <Link
            href={`/${locale}/order-lookup`}
            className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <PackageSearch className="h-4 w-4" />
            <span className="hidden sm:inline">{t("orderLookup")}</span>
          </Link>
          <Link
            href={`/${locale}/account`}
            className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <User className="h-4 w-4" />
            <span className="hidden sm:inline">{locale === "bn" ? "অ্যাকাউন্ট" : "Account"}</span>
          </Link>

          <Link href={switchedPath}>
            <Button variant="outline" size="sm" className="gap-1.5">
              <Globe className="h-3.5 w-3.5" />
              {otherLocale.toUpperCase()}
            </Button>
          </Link>

          <Link href={`/${locale}/cart`}>
            <Button variant="default" size="sm" className="relative gap-1.5">
              <ShoppingCart className="h-4 w-4" />
              <span className="hidden sm:inline">{t("cart")}</span>
              {items.length > 0 && (
                <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-xs font-bold text-indigo-700 shadow-xs">
                  {items.length}
                </span>
              )}
            </Button>
          </Link>
        </nav>
      </div>
    </header>
  );
}
