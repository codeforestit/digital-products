"use client";

import React, { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { CheckCircle2, Clock, Download, Loader2, RefreshCw, XCircle } from "lucide-react";
import { trackEvent } from "@/lib/pixel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface OrderDetail {
  _id: string;
  orderNumber: string;
  totalAmount: number;
  paymentMode: "automated" | "manual" | "free";
  paymentStatus: "pending" | "pending_verification" | "paid" | "failed" | "refunded";
  orderStatus: "pending" | "completed" | "cancelled";
  rejectionReason?: string | null;
  items: Array<{ productId: string; title: string; price: number }>;
  downloadTokens?: Array<{
    _id: string;
    productId: string;
    expiresAt: string;
    maxDownloads: number;
    downloadCount: number;
  }>;
}

export default function OrderConfirmationPage() {
  const t = useTranslations("order");
  const params = useParams<{ orderNumber: string }>();
  const searchParams = useSearchParams();
  const accessToken = searchParams.get("accessToken") || "";

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    const loadOrder = async () => {
      try {
        const res = await fetch(
          `/api/v1/orders/${encodeURIComponent(params.orderNumber)}?accessToken=${encodeURIComponent(
            accessToken
          )}`
        );
        const json = (await res.json()) as {
          success: boolean;
          data?: OrderDetail;
          error?: { message: string };
        };
        if (json.success && json.data) {
          setOrder(json.data);
          if (json.data.paymentStatus === "paid") {
            void trackEvent({
              eventName: "Purchase",
              orderId: json.data._id,
              value: json.data.totalAmount,
            });
          }
        } else {
          setError(json.error?.message || "Unable to load order");
        }
      } catch {
        setError("Network error while loading order");
      } finally {
        setLoading(false);
      }
    };
    void loadOrder();
  }, [params.orderNumber, accessToken]);

  const handleRetryPayment = async () => {
    setRetrying(true);
    try {
      const res = await fetch(`/api/v1/orders/${encodeURIComponent(params.orderNumber)}/retry-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { gatewayUrl: string };
      };
      if (json.success && json.data?.gatewayUrl) {
        window.location.href = json.data.gatewayUrl;
      }
    } finally {
      setRetrying(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="container mx-auto max-w-xl px-4 py-12">
        <Card>
          <CardContent className="p-8 text-center text-red-600">
            {error || "Order not found"}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-2xl px-4 py-10">
      <Card>
        <CardHeader className="text-center">
          {order.paymentStatus === "paid" ? (
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
          ) : order.paymentStatus === "failed" || order.paymentStatus === "refunded" ? (
            <XCircle className="mx-auto h-12 w-12 text-red-600" />
          ) : (
            <Clock className="mx-auto h-12 w-12 text-amber-500" />
          )}
          <CardTitle className="mt-2 text-2xl">
            {order.paymentStatus === "paid"
              ? t("confirmedTitle")
              : order.paymentStatus === "failed"
                ? t("failedTitle")
                : t("pendingTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="rounded-lg bg-slate-50 p-4 text-sm space-y-1.5">
            <p>
              <span className="text-slate-500">{t("orderNumber")}:</span>{" "}
              <strong className="font-mono">{order.orderNumber}</strong>
            </p>
            <p>
              <span className="text-slate-500">{t("status")}:</span>{" "}
              <strong className="uppercase">{order.paymentStatus.replace("_", " ")}</strong>
            </p>
            <p>
              <span className="text-slate-500">Total:</span> <strong>৳{order.totalAmount}</strong>
            </p>
            {order.rejectionReason && (
              <p className="text-red-600">Reason: {order.rejectionReason}</p>
            )}
          </div>

          {order.paymentMode === "automated" && order.paymentStatus === "pending" && (
            <Button
              onClick={handleRetryPayment}
              disabled={retrying}
              className="w-full gap-2 bg-emerald-600 hover:bg-emerald-700"
            >
              <RefreshCw className="h-4 w-4" />
              {t("retryPayment")}
            </Button>
          )}

          {order.paymentStatus === "paid" && order.downloadTokens && (
            <div className="space-y-3">
              <h3 className="font-semibold text-slate-900">{t("downloadsReady")}</h3>
              {order.downloadTokens.map((tok, idx) => (
                <div
                  key={tok._id || idx}
                  className="flex items-center justify-between rounded-lg border p-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      Item #{idx + 1} ({tok.maxDownloads - tok.downloadCount} downloads left)
                    </p>
                    <p className="text-xs text-slate-500">
                      {t("expiresAt")}: {new Date(tok.expiresAt).toLocaleString()}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                    <Download className="h-4 w-4" />
                    Check confirmation email for secure token link
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
