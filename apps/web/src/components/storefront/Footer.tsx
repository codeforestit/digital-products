"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";

export function Footer() {
  const t = useTranslations("footer");
  const nav = useTranslations("nav");
  const locale = useLocale();

  return (
    <footer className="border-t border-white/10 bg-[#111315] text-slate-300">
      <div className="container mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-12 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-2.5 font-bold text-white">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow-xs">
              <img
                src="/images/digiperch-icon.png"
                alt="DigiPerch"
                className="h-full w-full object-contain"
              />
            </span>
            <span className="text-lg font-extrabold tracking-tight">
              <span className="text-[#44ED90]">Digi</span>
              <span className="text-white">Perch</span>
            </span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">{t("tagline")}</p>
        </div>

        <div>
          <h4 className="font-semibold text-white">{t("quickLinks")}</h4>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href={`/${locale}/products`} className="hover:text-white">
                {nav("catalog")}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}/order-lookup`} className="hover:text-white">
                {nav("orderLookup")}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}/cart`} className="hover:text-white">
                {nav("cart")}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="font-semibold text-white">{t("legal")}</h4>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href={`/${locale}/legal/terms`} className="hover:text-white">
                {t("terms")}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}/legal/privacy`} className="hover:text-white">
                {t("privacy")}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}/legal/refund`} className="hover:text-white">
                {t("refund")}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}/legal/contact`} className="hover:text-white">
                {t("contact")}
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-800 py-4 text-center text-xs text-slate-500">
        &copy; {new Date().getFullYear()} {nav("brand")}. All rights reserved.
      </div>
    </footer>
  );
}
