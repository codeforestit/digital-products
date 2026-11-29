"use client";

import { useEffect } from "react";
import Script from "next/script";
import type { TrackingEventName } from "@digital-product/shared";
import { trackEvent } from "@/lib/pixel";

interface PixelTrackerProps {
  eventName?: TrackingEventName;
  productId?: string;
  landingPageId?: string;
  value?: number;
}

export function PixelTracker({
  eventName = "PageView",
  productId,
  landingPageId,
  value,
}: PixelTrackerProps) {
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;

  useEffect(() => {
    void trackEvent({ eventName, productId, landingPageId, value });
  }, [eventName, productId, landingPageId, value]);

  if (!pixelId) return null;

  return (
    <Script
      id="meta-pixel-init"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{
        __html: `
          !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
          n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
          n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
          t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}
          (window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
          fbq('init', '${pixelId}');
        `,
      }}
    />
  );
}
