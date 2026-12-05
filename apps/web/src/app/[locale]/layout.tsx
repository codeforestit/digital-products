import React from "react";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { CartProvider } from "@/lib/cart-context";
import { Navbar } from "@/components/storefront/Navbar";
import { Footer } from "@/components/storefront/Footer";
import { FloatingWhatsApp } from "@/components/storefront/FloatingWhatsApp";

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!(routing.locales as readonly string[]).includes(locale)) {
    notFound();
  }

  const messages = await getMessages();
  const r2Cdn = process.env.NEXT_PUBLIC_R2_CDN_URL;

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <CartProvider>
        {r2Cdn && <link rel="preconnect" href={r2Cdn} crossOrigin="anonymous" />}
        <div className="flex min-h-screen flex-col bg-[#FAFAFA]">
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <FloatingWhatsApp />
        </div>
      </CartProvider>
    </NextIntlClientProvider>
  );
}
