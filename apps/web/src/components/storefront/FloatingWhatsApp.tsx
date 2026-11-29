"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { MessageCircle } from "lucide-react";

interface FloatingWhatsAppProps {
  productTitle?: string;
}

export function FloatingWhatsApp({ productTitle }: FloatingWhatsAppProps) {
  const t = useTranslations("whatsapp");
  const adminNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "8801700000000").replace(/\D/g, "");

  const currentUrl = typeof window !== "undefined" ? window.location.href : "";
  const message = productTitle
    ? t("productMsg", { title: productTitle, url: currentUrl })
    : t("defaultMsg");

  const href = `https://wa.me/${adminNumber}?text=${encodeURIComponent(message)}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("tooltip")}
      title={t("tooltip")}
      className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg transition-transform hover:scale-105 hover:bg-emerald-600 focus:outline-none focus:ring-4 focus:ring-emerald-300"
    >
      <MessageCircle className="h-7 w-7" />
    </a>
  );
}
