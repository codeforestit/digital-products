"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  BD_PHONE_REGEX,
  TRX_ID_REGEX,
  type ActivePaymentMethodsDTO,
  type CouponValidationResultDTO,
  type PaymentMethod,
  type PaymentMode,
} from "@digital-product/shared";
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Loader2,
  ShieldCheck,
  Tag,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { trackEvent } from "@/lib/pixel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface CheckoutLineItem {
  productId: string;
  title: string;
  titleBn?: string;
  price: number;
  discountPrice?: number | null;
}

interface CheckoutFormProps {
  items: CheckoutLineItem[];
  initialCouponCode?: string | null;
  landingPageId?: string;
  onOrderSuccess?: () => void;
}

function PaymentProviderBadge({ provider }: { provider: string }) {
  const key = provider.toLowerCase();
  if (key === "bkash") {
    return (
      <span className="inline-flex h-10 w-12 shrink-0 items-center justify-center rounded-xl border border-pink-100 bg-white p-1 shadow-xs">
        <img
          src="/images/bkash-logo.svg"
          alt="bKash"
          className="h-full w-full object-contain"
        />
      </span>
    );
  }
  if (key === "nagad") {
    return (
      <span className="inline-flex h-10 w-12 shrink-0 items-center justify-center rounded-xl border border-orange-100 bg-white p-1 shadow-xs">
        <img
          src="/images/nagad-logo.svg"
          alt="Nagad"
          className="h-full w-full object-contain"
        />
      </span>
    );
  }
  return (
    <span className="inline-flex h-10 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
      <CreditCard className="h-5 w-5" />
    </span>
  );
}

export function CheckoutForm({
  items,
  initialCouponCode,
  landingPageId,
  onOrderSuccess,
}: CheckoutFormProps) {
  const t = useTranslations("checkout");
  const locale = useLocale() as "en" | "bn";
  const router = useRouter();

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [marketingOptIn, setMarketingOptIn] = useState(false);

  const [couponInput, setCouponInput] = useState(initialCouponCode || "");
  const [couponResult, setCouponResult] = useState<CouponValidationResultDTO | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);

  const [methods, setMethods] = useState<ActivePaymentMethodsDTO | null>(null);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("manual");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("bkash");
  const [senderNumber, setSenderNumber] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [copiedNumber, setCopiedNumber] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [accountChecked, setAccountChecked] = useState(false);
  const [signedInCustomer, setSignedInCustomer] = useState<{
    name: string;
    email: string;
    phone: string;
  } | null>(null);

  const subtotal = items.reduce((sum, item) => {
    const eff =
      item.discountPrice != null && item.discountPrice < item.price
        ? item.discountPrice
        : item.price;
    return sum + eff;
  }, 0);

  const discountAmount = couponResult?.isValid ? couponResult.discountAmount : 0;
  const finalTotal = Math.max(0, subtotal - discountAmount);

  useEffect(() => {
    void fetch("/api/v1/payment-methods")
      .then((r) => r.json())
      .then((json: { success: boolean; data?: ActivePaymentMethodsDTO }) => {
        if (json.success && json.data) {
          setMethods(json.data);
          if (json.data.automated.providers.length > 0) {
            setPaymentMode("automated");
            setPaymentMethod(json.data.automated.providers[0]!);
          } else if (json.data.manual.length > 0) {
            setPaymentMode("manual");
            setPaymentMethod(json.data.manual[0]!.provider);
          }
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    void fetch("/api/v1/account/profile", { credentials: "include" })
      .then(async (r) => {
        if (!r.ok) return null;
        return (await r.json()) as {
          profile?: { name?: string; email?: string; phone?: string };
        };
      })
      .then((json) => {
        if (json?.profile?.email) {
          const p = {
            name: json.profile.name || "",
            email: json.profile.email || "",
            phone: json.profile.phone || "",
          };
          setSignedInCustomer(p);
          setCustomerName((prev) => prev || p.name);
          setCustomerEmail((prev) => prev || p.email);
          setCustomerPhone((prev) => prev || p.phone);
        }
      })
      .catch(() => {})
      .finally(() => setAccountChecked(true));
  }, []);

  const handleApplyCoupon = async (codeToValidate = couponInput) => {
    const code = codeToValidate.trim().toUpperCase();
    if (!code || items.length === 0) return;

    setCouponLoading(true);
    setCouponError(null);
    try {
      const res = await fetch("/api/v1/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          items: items.map((i) => ({ productId: i.productId })),
          customerEmail: customerEmail || undefined,
          customerPhone: customerPhone || undefined,
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: CouponValidationResultDTO;
        error?: { message: string };
      };
      if (json.success && json.data) {
        setCouponResult(json.data);
      } else {
        setCouponResult(null);
        setCouponError(json.error?.message || "Invalid coupon");
      }
    } catch {
      setCouponError("Unable to validate coupon");
    } finally {
      setCouponLoading(false);
    }
  };

  useEffect(() => {
    if (initialCouponCode && items.length > 0) {
      void handleApplyCoupon(initialCouponCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCouponCode]);

  const activeManualChannel = methods?.manual.find((m) => m.provider === paymentMethod);

  const handleCopy = (num: string) => {
    void navigator.clipboard.writeText(num);
    setCopiedNumber(true);
    setTimeout(() => setCopiedNumber(false), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!BD_PHONE_REGEX.test(customerPhone.trim())) {
      setErrorMsg("Please enter a valid Bangladeshi phone number (e.g. 01712345678)");
      return;
    }

    const effectiveMode: PaymentMode = finalTotal === 0 ? "free" : paymentMode;
    if (effectiveMode === "manual") {
      if (!BD_PHONE_REGEX.test(senderNumber.trim())) {
        setErrorMsg("Please enter a valid sender MFS phone number");
        return;
      }
      if (!TRX_ID_REGEX.test(transactionId.trim().toUpperCase())) {
        setErrorMsg("Please enter a valid Transaction ID (6-30 uppercase alphanumeric chars)");
        return;
      }
    }

    setSubmitting(true);
    void trackEvent({
      eventName: "InitiateCheckout",
      landingPageId,
      value: finalTotal,
    });

    try {
      const res = await fetch("/api/v1/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((i) => ({ productId: i.productId })),
          customerName,
          customerEmail,
          customerPhone,
          locale,
          couponCode: couponResult?.isValid ? couponResult.code : null,
          paymentMode: effectiveMode,
          paymentMethod: effectiveMode === "free" ? "free" : paymentMethod,
          ...(effectiveMode === "manual"
            ? {
                senderNumber,
                transactionId: transactionId.trim().toUpperCase(),
              }
            : {}),
          marketingOptIn,
        }),
      });

      const json = (await res.json()) as {
        success: boolean;
        data?: {
          orderNumber: string;
          orderAccessToken: string;
          gatewayUrl?: string;
        };
        error?: { message: string };
      };

      if (!json.success || !json.data) {
        setErrorMsg(json.error?.message || "Order submission failed");
        return;
      }

      onOrderSuccess?.();

      if (json.data.gatewayUrl) {
        window.location.href = json.data.gatewayUrl;
        return;
      }

      router.push(
        `/${locale}/order-confirmation/${json.data.orderNumber}?accessToken=${encodeURIComponent(
          json.data.orderAccessToken
        )}`
      );
    } catch {
      setErrorMsg("Network error while placing order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {accountChecked && !signedInCustomer && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/80 p-4 shadow-xs">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <UserPlus className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900">
                {locale === "bn"
                  ? "ডাউনলোড নিরাপদ রাখতে আগে অ্যাকাউন্ট তৈরি / লগইন করুন"
                  : "Sign in or create an account before checkout"}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                {locale === "bn"
                  ? "অ্যাকাউন্টে লগইন করে অর্ডার করলে আপনার সব প্রোডাক্ট, ডাউনলোড লিংক ও রসিদ অ্যাকাউন্টে সেভ থাকবে এবং পরবর্তীতে যেকোনো সময় ডাউনলোড করতে পারবেন।"
                  : "Signing in saves your purchased products, download links, and receipts safely inside your account so you can re-download anytime."}
              </p>
            </div>
          </div>
          <Link href={`/${locale}/account`} className="shrink-0">
            <Button type="button" size="sm" variant="default" className="gap-1.5">
              <UserPlus className="h-3.5 w-3.5" />
              {locale === "bn" ? "অ্যাকাউন্ট তৈরি / লগইন" : "Create Account / Sign In"}
            </Button>
          </Link>
        </div>
      )}

      {signedInCustomer && (
        <div className="flex items-center gap-3 rounded-2xl border border-[#44ED90]/60 bg-[#44ED90]/15 px-4 py-3 text-xs font-medium text-[#0A5A57]">
          <UserCheck className="h-4 w-4 shrink-0 text-[#0A5A57]" />
          <span>
            {locale === "bn" ? (
              <>
                <strong>{signedInCustomer.name}</strong> ({signedInCustomer.email}) হিসেবে লগইন করা আছে — আপনার সব ডাউনলোড অ্যাকাউন্টে সেভ থাকবে।
              </>
            ) : (
              <>
                Signed in as <strong>{signedInCustomer.name}</strong> ({signedInCustomer.email}) — your downloads will be saved safely in your account.
              </>
            )}
          </span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t("contactInfo")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="customerName">{t("name")}</Label>
            <Input
              id="customerName"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Tanvir Ahmed"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="customerEmail">{t("email")}</Label>
              <Input
                id="customerEmail"
                type="email"
                required
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="customerPhone">{t("phone")}</Label>
              <Input
                id="customerPhone"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="017XXXXXXXX"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={marketingOptIn}
              onChange={(e) => setMarketingOptIn(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            {t("marketingOptIn")}
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Tag className="h-4 w-4 text-emerald-600" />
            {t("couponTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex gap-2">
            <Input
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
              placeholder={t("couponPlaceholder")}
            />
            <Button
              type="button"
              variant="outline"
              disabled={couponLoading}
              onClick={() => void handleApplyCoupon()}
            >
              {couponLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : t("applyCoupon")}
            </Button>
          </div>
          <p className="text-xs text-slate-500">{t("couponNote")}</p>
          {couponError && <p className="text-xs font-medium text-red-600">{couponError}</p>}
          {couponResult?.isValid && (
            <p className="text-xs font-medium text-emerald-700">
              {couponResult.code} applied! -৳{couponResult.discountAmount}
            </p>
          )}
        </CardContent>
      </Card>

      {finalTotal > 0 && (
        <Card className="rounded-2xl border-slate-200/80 shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-bold text-slate-900">{t("paymentMethod")}</CardTitle>
            <p className="text-xs text-slate-500">
              {locale === "bn"
                ? "আপনার পছন্দের পেমেন্ট মাধ্যম বেছে নিন"
                : "Choose your preferred payment method below"}
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {methods?.automated.providers.map((prov) => {
                const selected = paymentMode === "automated" && paymentMethod === prov;
                return (
                  <button
                    key={prov}
                    type="button"
                    onClick={() => {
                      setPaymentMode("automated");
                      setPaymentMethod(prov);
                    }}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
                      selected
                        ? "border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/20"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <PaymentProviderBadge provider={prov} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {prov.toUpperCase()}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          {t("automatedTab")}
                        </p>
                      </div>
                    </div>
                    {selected && (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-indigo-600" />
                    )}
                  </button>
                );
              })}

              {methods?.manual.map((ch) => {
                const selected = paymentMode === "manual" && paymentMethod === ch.provider;
                const isBkash = ch.provider.toLowerCase() === "bkash";
                const isNagad = ch.provider.toLowerCase() === "nagad";
                const displayName = isBkash
                  ? locale === "bn"
                    ? "বিকাশ (bKash)"
                    : "bKash"
                  : isNagad
                    ? locale === "bn"
                      ? "নগদ (Nagad)"
                      : "Nagad"
                    : ch.provider.toUpperCase();
                const activeClasses = isBkash
                  ? "border-[#E2136E] bg-pink-50/60 ring-2 ring-[#E2136E]/15"
                  : isNagad
                    ? "border-[#F7941D] bg-orange-50/60 ring-2 ring-[#F7941D]/15"
                    : "border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/20";

                return (
                  <button
                    key={ch.provider}
                    type="button"
                    onClick={() => {
                      setPaymentMode("manual");
                      setPaymentMethod(ch.provider);
                    }}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
                      selected
                        ? activeClasses
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <PaymentProviderBadge provider={ch.provider} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">{displayName}</p>
                        <p className="truncate text-[11px] text-slate-500">
                          {locale === "bn" ? "সেন্ড মানি • ম্যানুয়াল" : "Send Money • Manual"}
                        </p>
                      </div>
                    </div>
                    {selected && (
                      <CheckCircle2
                        className={`h-5 w-5 shrink-0 ${
                          isBkash
                            ? "text-[#E2136E]"
                            : isNagad
                              ? "text-[#F7941D]"
                              : "text-indigo-600"
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {paymentMode === "manual" && (
              <div className="space-y-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4">
                {activeManualChannel && (
                  <div className="space-y-3 text-sm">
                    {/* Account Number Copy Box */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
                      <div className="flex items-center gap-3">
                        <PaymentProviderBadge provider={activeManualChannel.provider} />
                        <div>
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                            {activeManualChannel.provider} ({activeManualChannel.accountType})
                          </span>
                          <p className="font-mono text-base font-extrabold text-slate-900">
                            {activeManualChannel.accountNumber || "01700000000"}
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleCopy(activeManualChannel.accountNumber || "01700000000")}
                      >
                        {copiedNumber ? (
                          <Check className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                        <span className="ml-1.5">{copiedNumber ? t("copied") : t("copyNumber")}</span>
                      </Button>
                    </div>

                    {/* Step-by-Step Direction Box */}
                    <div className="rounded-xl border border-emerald-200/70 bg-white/90 p-3.5">
                      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-emerald-800">
                        {locale === "bn"
                          ? "পেমেন্ট করার সহজ ৩টি ধাপ:"
                          : "3 Easy Steps to Complete Payment:"}
                      </p>
                      <ol className="space-y-1.5 text-xs leading-relaxed text-slate-700">
                        <li className="flex items-start gap-2">
                          <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white">
                            1
                          </span>
                          <span>
                            {locale === "bn" ? (
                              <>
                                আপনার{" "}
                                <strong className="capitalize">{activeManualChannel.provider}</strong>{" "}
                                অ্যাপ বা ডায়াল (
                                {activeManualChannel.provider.toLowerCase() === "bkash"
                                  ? "*247#"
                                  : "*167#"}
                                ) থেকে <strong>&ldquo;Send Money&rdquo;</strong> অপশনে যান।
                              </>
                            ) : (
                              <>
                                Open your{" "}
                                <strong className="capitalize">{activeManualChannel.provider}</strong>{" "}
                                App or dial{" "}
                                {activeManualChannel.provider.toLowerCase() === "bkash"
                                  ? "*247#"
                                  : "*167#"}{" "}
                                and select <strong>&ldquo;Send Money&rdquo;</strong>.
                              </>
                            )}
                          </span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white">
                            2
                          </span>
                          <span>
                            {locale === "bn" ? (
                              <>
                                ওপরের নম্বরে ঠিক <strong>৳{finalTotal}</strong> টাকা পাঠান (Account Type:{" "}
                                <span className="capitalize">{activeManualChannel.accountType}</span>)।
                              </>
                            ) : (
                              <>
                                Send exactly <strong>৳{finalTotal}</strong> to the number above (
                                <span className="capitalize">{activeManualChannel.accountType}</span>{" "}
                                account).
                              </>
                            )}
                          </span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white">
                            3
                          </span>
                          <span>
                            {locale === "bn"
                              ? "টাকা পাঠানোর পর আপনার Sender Number এবং SMS/অ্যাপে পাওয়া Transaction ID (TrxID) নিচে লিখে Place Order বাটনে ক্লিক করুন।"
                              : "Enter your Sender Number and the Transaction ID (TrxID) from your confirmation SMS below, then click Place Order."}
                          </span>
                        </li>
                      </ol>
                      {(locale === "bn"
                        ? activeManualChannel.instructionsBn
                        : activeManualChannel.instructions) && (
                        <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] font-medium text-slate-600">
                          {locale === "bn"
                            ? activeManualChannel.instructionsBn
                            : activeManualChannel.instructions}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="senderNumber">{t("senderNumber")}</Label>
                    <Input
                      id="senderNumber"
                      required
                      value={senderNumber}
                      onChange={(e) => setSenderNumber(e.target.value)}
                      placeholder="017XXXXXXXX"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="transactionId">{t("trxId")}</Label>
                    <Input
                      id="transactionId"
                      required
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value.toUpperCase())}
                      placeholder="BL94K82MXP"
                    />
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="rounded-lg border bg-slate-50 p-4 space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-slate-600">Subtotal</span>
          <span className="font-medium">৳{subtotal}</span>
        </div>
        {discountAmount > 0 && (
          <div className="flex justify-between text-emerald-700">
            <span>{t("discount")}</span>
            <span>-৳{discountAmount}</span>
          </div>
        )}
        <div className="flex justify-between border-t pt-2 text-base font-bold text-slate-900">
          <span>{t("total")}</span>
          <span>৳{finalTotal}</span>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
          {errorMsg}
        </div>
      )}

      <Button
        type="submit"
        size="lg"
        disabled={submitting || items.length === 0}
        className="w-full gap-2 text-base"
      >
        {submitting ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <ShieldCheck className="h-5 w-5" />
        )}
        {finalTotal === 0 ? t("freeOrder") : `${t("placeOrder")} — ৳${finalTotal}`}
      </Button>
    </form>
  );
}
