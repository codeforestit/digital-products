"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale } from "next-intl";
import {
  Download,
  FileText,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  ShoppingBag,
  Star,
  User as UserIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface CustomerProfile {
  id: string;
  email: string;
  name: string;
  phone: string;
  preferredLocale: "en" | "bn";
  marketingOptIn: boolean;
  isSuppressed: boolean;
}

interface DownloadItem {
  id: string;
  orderId: string;
  orderNumber: string;
  product: {
    id: string;
    title: string;
    titleBn: string;
    slug: string;
    thumbnailUrl: string;
    type: string;
  } | null;
  expiresAt: string;
  maxDownloads: number;
  downloadCount: number;
  remainingDownloads: number;
  isRevoked: boolean;
  regenerationStatus: "none" | "requested" | "approved" | "denied";
}

interface OrderItem {
  productId: string;
  title: string;
  price: number;
  isBundle: boolean;
}

interface CustomerOrder {
  _id: string;
  orderNumber: string;
  items: OrderItem[];
  subtotalAmount: number;
  discountAmount: number;
  couponCode: string | null;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  createdAt: string;
}

function formatExpiryCountdown(expiresAt: string, isBn: boolean): string {
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) {
    return isBn ? "মেয়াদ শেষ" : "Expired";
  }
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);
  if (days > 0) {
    return isBn ? `${days} দিন বাকি` : `${days}d ${hours % 24}h left`;
  }
  const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  return isBn ? `${hours} ঘণ্টা ${mins} মি. বাকি` : `${hours}h ${mins}m left`;
}

export default function AccountPage() {
  const locale = useLocale();
  const isBn = locale === "bn";
  const searchParams = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [downloads, setDownloads] = useState<DownloadItem[]>([]);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [activeTab, setActiveTab] = useState<"downloads" | "orders" | "reviews" | "profile">(
    "downloads"
  );
  const [authMode, setAuthMode] = useState<"login" | "register" | "magic" | "forgot" | "reset">(
    "login"
  );
  const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);

  // Auth form fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [resetToken, setResetToken] = useState("");

  // Review form state
  const [reviewOrderId, setReviewOrderId] = useState("");
  const [reviewProductId, setReviewProductId] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");

  // Profile form state
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editLocale, setEditLocale] = useState<"en" | "bn">("en");
  const [editMarketing, setEditMarketing] = useState(false);

  const loadPortalData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/account/profile", { credentials: "include" });
      if (!res.ok) {
        setProfile(null);
        return;
      }
      const data = (await res.json()) as { profile: CustomerProfile };
      setProfile(data.profile);
      setEditName(data.profile.name);
      setEditPhone(data.profile.phone);
      setEditLocale(data.profile.preferredLocale);
      setEditMarketing(data.profile.marketingOptIn);

      const [dlRes, ordRes] = await Promise.all([
        fetch("/api/v1/account/downloads", { credentials: "include" }),
        fetch("/api/v1/account/orders", { credentials: "include" }),
      ]);
      if (dlRes.ok) {
        const dlData = (await dlRes.json()) as { downloads: DownloadItem[] };
        setDownloads(dlData.downloads);
      }
      if (ordRes.ok) {
        const ordData = (await ordRes.json()) as { orders: CustomerOrder[] };
        setOrders(ordData.orders);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const magicToken = searchParams.get("magicToken");
    const rToken = searchParams.get("resetToken");

    if (magicToken) {
      (async () => {
        setSubmitting(true);
        try {
          const res = await fetch("/api/v1/auth/customer/magic-link/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ token: magicToken }),
          });
          if (res.ok) {
            setStatusMsg({
              type: "success",
              text: isBn ? "ম্যাজিক লিংক সফলভাবে যাচাই হয়েছে!" : "Signed in via magic link!",
            });
            await loadPortalData();
          } else {
            const err = await res.json().catch(() => ({}));
            setStatusMsg({
              type: "error",
              text: err.message || (isBn ? "অবৈধ বা মেয়াদোত্তীর্ণ লিংক" : "Invalid or expired magic link"),
            });
            setLoading(false);
          }
        } finally {
          setSubmitting(false);
        }
      })();
      return;
    }

    if (rToken) {
      setResetToken(rToken);
      setAuthMode("reset");
    }

    void loadPortalData();
  }, [searchParams, isBn, loadPortalData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/v1/auth/customer/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setStatusMsg({ type: "error", text: err.message || "Login failed" });
        return;
      }
      await loadPortalData();
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/v1/auth/customer/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name,
          email,
          phone,
          password,
          preferredLocale: locale === "bn" ? "bn" : "en",
          marketingOptIn,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setStatusMsg({ type: "error", text: err.message || "Registration failed" });
        return;
      }
      await loadPortalData();
    } finally {
      setSubmitting(false);
    }
  };

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/v1/auth/customer/magic-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, locale: locale === "bn" ? "bn" : "en" }),
      });
      if (res.ok) {
        setStatusMsg({
          type: "success",
          text: isBn
            ? "আপনার ইমেইলে সাইন-ইন লিংক পাঠানো হয়েছে।"
            : "Magic sign-in link sent to your email.",
        });
      } else {
        const err = await res.json().catch(() => ({}));
        setStatusMsg({ type: "error", text: err.message || "Failed to send magic link" });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    try {
      await fetch("/api/v1/auth/customer/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      setStatusMsg({
        type: "success",
        text: isBn
          ? "অ্যাকাউন্ট থাকলে পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে।"
          : "If an account exists, a password reset link has been sent.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/v1/auth/customer/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: resetToken, newPassword: password }),
      });
      if (res.ok) {
        setStatusMsg({
          type: "success",
          text: isBn ? "পাসওয়ার্ড আপডেট হয়েছে। এখন লগইন করুন।" : "Password reset! Please sign in.",
        });
        setAuthMode("login");
        setPassword("");
      } else {
        const err = await res.json().catch(() => ({}));
        setStatusMsg({ type: "error", text: err.message || "Password reset failed" });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/v1/auth/customer/logout", { method: "POST", credentials: "include" });
    setProfile(null);
    setDownloads([]);
    setOrders([]);
  };

  const handleDownloadNow = async (tokenId: string) => {
    setStatusMsg(null);
    const res = await fetch(`/api/v1/account/downloads/${tokenId}/url`, { credentials: "include" });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setStatusMsg({ type: "error", text: err.message || "Unable to generate download link" });
      return;
    }
    const data = (await res.json()) as { downloadUrl: string };
    window.open(data.downloadUrl, "_blank", "noopener,noreferrer");
    await loadPortalData();
  };

  const handleRequestRegeneration = async (tokenId: string) => {
    setStatusMsg(null);
    const res = await fetch(`/api/v1/account/downloads/${tokenId}/request-regeneration`, {
      method: "POST",
      credentials: "include",
    });
    if (res.ok) {
      setStatusMsg({
        type: "success",
        text: isBn ? "লিংক রিজেনারেশন অনুরোধ পাঠানো হয়েছে।" : "Regeneration request submitted.",
      });
      await loadPortalData();
    } else {
      const err = await res.json().catch(() => ({}));
      setStatusMsg({ type: "error", text: err.message || "Request failed" });
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/v1/account/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          orderId: reviewOrderId,
          productId: reviewProductId,
          rating: reviewRating,
          comment: reviewComment,
        }),
      });
      if (res.ok) {
        setStatusMsg({
          type: "success",
          text: isBn ? "আপনার রিভিউ জমা হয়েছে!" : "Thank you! Your verified review was submitted.",
        });
        setReviewComment("");
      } else {
        const err = await res.json().catch(() => ({}));
        setStatusMsg({ type: "error", text: err.message || "Could not submit review" });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/v1/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: editName,
          phone: editPhone,
          preferredLocale: editLocale,
          marketingOptIn: editMarketing,
        }),
      });
      if (res.ok) {
        setStatusMsg({
          type: "success",
          text: isBn ? "প্রোফাইল আপডেট হয়েছে।" : "Profile updated successfully.",
        });
        await loadPortalData();
      } else {
        const err = await res.json().catch(() => ({}));
        setStatusMsg({ type: "error", text: err.message || "Update failed" });
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 py-16 text-slate-500">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
        <p className="text-sm font-medium">{isBn ? "লোড হচ্ছে..." : "Loading your account..."}</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-[75vh] bg-gradient-to-b from-indigo-50/40 via-white to-white px-4 py-12 sm:py-16">
        <div className="container mx-auto max-w-md">
          <Card className="rounded-3xl border-slate-200/80 shadow-lg shadow-slate-200/50">
            <CardHeader className="pb-4 text-center">
              <span className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25">
                <UserIcon className="h-6 w-6" />
              </span>
              <CardTitle className="text-2xl font-extrabold tracking-tight text-slate-900">
                {isBn ? "কাস্টমার অ্যাকাউন্ট" : "Customer Account"}
              </CardTitle>
              <CardDescription className="mt-1">
                {isBn
                  ? "আপনার ডাউনলোড ও অর্ডার ইতিহাস দেখতে সাইন-ইন করুন।"
                  : "Sign in to access your digital downloads, receipts, and order history."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setAuthMode("login")}
                  className={`rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                    authMode === "login"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {isBn ? "লগইন" : "Sign In"}
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode("register")}
                  className={`rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                    authMode === "register"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {isBn ? "নিবন্ধন" : "Register"}
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode("magic")}
                  className={`inline-flex items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs font-semibold transition ${
                    authMode === "magic"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Mail className="h-3.5 w-3.5" />
                  {isBn ? "ম্যাজিক" : "Magic"}
                </button>
              </div>

              {statusMsg && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                    statusMsg.type === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-rose-200 bg-rose-50 text-rose-700"
                  }`}
                >
                  {statusMsg.text}
                </div>
              )}

            {authMode === "login" && (
              <form onSubmit={handleLogin} className="space-y-3">
                <Input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <Input
                  type="password"
                  required
                  placeholder={isBn ? "পাসওয়ার্ড" : "Password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <Button type="submit" className="w-full" disabled={submitting}>
                  {isBn ? "সাইন ইন করুন" : "Sign In"}
                </Button>
                <button
                  type="button"
                  onClick={() => setAuthMode("forgot")}
                  className="text-xs text-emerald-700 hover:underline"
                >
                  {isBn ? "পাসওয়ার্ড ভুলে গেছেন?" : "Forgot password?"}
                </button>
              </form>
            )}

            {authMode === "register" && (
              <form onSubmit={handleRegister} className="space-y-3">
                <Input
                  required
                  placeholder={isBn ? "পুরো নাম" : "Full Name"}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <Input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <Input
                  required
                  placeholder="017XXXXXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                <Input
                  type="password"
                  required
                  minLength={8}
                  placeholder={isBn ? "পাসওয়ার্ড (সর্বনিম্ন ৮ অক্ষর)" : "Password (min 8 chars)"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <label className="flex items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={marketingOptIn}
                    onChange={(e) => setMarketingOptIn(e.target.checked)}
                  />
                  {isBn ? "নতুন অফার ও আপডেট ইমেইলে পেতে চাই" : "Receive product updates & offers"}
                </label>
                <Button type="submit" className="w-full" disabled={submitting}>
                  {isBn ? "অ্যাকাউন্ট তৈরি করুন" : "Create Account"}
                </Button>
              </form>
            )}

            {authMode === "magic" && (
              <form onSubmit={handleMagicLink} className="space-y-3">
                <Input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <Button type="submit" className="w-full" disabled={submitting}>
                  {isBn ? "ম্যাজিক লিংক পাঠান" : "Send Magic Sign-In Link"}
                </Button>
              </form>
            )}

            {authMode === "forgot" && (
              <form onSubmit={handleForgotPassword} className="space-y-3">
                <Input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <Button type="submit" className="w-full" disabled={submitting}>
                  {isBn ? "রিসেট লিংক পাঠান" : "Send Reset Link"}
                </Button>
                <button
                  type="button"
                  onClick={() => setAuthMode("login")}
                  className="text-xs text-slate-600 hover:underline"
                >
                  {isBn ? "লগইনে ফিরে যান" : "Back to Sign In"}
                </button>
              </form>
            )}

            {authMode === "reset" && (
              <form onSubmit={handleResetPassword} className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
                  <KeyRound className="h-4 w-4" />
                  {isBn ? "নতুন পাসওয়ার্ড সেট করুন" : "Set New Password"}
                </div>
                <Input
                  type="password"
                  required
                  minLength={8}
                  placeholder={isBn ? "নতুন পাসওয়ার্ড" : "New Password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <Button type="submit" className="w-full" disabled={submitting}>
                  {isBn ? "পাসওয়ার্ড আপডেট করুন" : "Update Password"}
                </Button>
              </form>
            )}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const paidOrders = orders.filter((o) => o.paymentStatus === "paid");

  return (
    <div className="min-h-[75vh] bg-gradient-to-b from-slate-50/70 via-white to-white">
      <div className="container mx-auto max-w-6xl space-y-6 px-4 py-8 sm:py-10">
        {/* Profile Header Card */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center gap-3.5">
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-sm font-extrabold text-white shadow-sm shadow-indigo-500/20">
              {profile.name.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                {isBn ? `স্বাগতম, ${profile.name}` : `Welcome, ${profile.name}`}
              </h1>
              <p className="truncate text-sm text-slate-500">{profile.email}</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={handleLogout} className="gap-1.5">
            <LogOut className="h-4 w-4" />
            {isBn ? "লগআউট" : "Sign Out"}
          </Button>
        </div>

        {/* Pastel Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl bg-[#ECFDF5] p-4">
            <p className="text-xs font-medium text-slate-600">
              {isBn ? "ডাউনলোড লাইব্রেরি" : "Digital Downloads"}
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-emerald-700">{downloads.length}</p>
          </div>
          <div className="rounded-2xl bg-[#EFF4FE] p-4">
            <p className="text-xs font-medium text-slate-600">
              {isBn ? "মোট অর্ডার" : "Total Orders"}
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-slate-900">{orders.length}</p>
          </div>
          <div className="rounded-2xl bg-[#FDF3EA] p-4">
            <p className="text-xs font-medium text-slate-600">
              {isBn ? "পেইড অর্ডার" : "Verified Paid Orders"}
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-amber-800">{paidOrders.length}</p>
          </div>
        </div>

        {statusMsg && (
          <div
            className={`rounded-2xl border px-4 py-3 text-sm font-medium ${
              statusMsg.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        {/* Pill Tab Bar */}
        <div className="inline-flex w-full flex-wrap gap-1.5 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-xs sm:w-auto">
          <Button
            variant={activeTab === "downloads" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("downloads")}
            className="gap-1.5 rounded-xl"
          >
            <Download className="h-4 w-4" />
            {isBn ? "ডাউনলোড লাইব্রেরি" : "My Downloads"} ({downloads.length})
          </Button>
          <Button
            variant={activeTab === "orders" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("orders")}
            className="gap-1.5 rounded-xl"
          >
            <ShoppingBag className="h-4 w-4" />
            {isBn ? "অর্ডার ইতিহাস" : "Order History"} ({orders.length})
          </Button>
          <Button
            variant={activeTab === "reviews" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("reviews")}
            className="gap-1.5 rounded-xl"
          >
            <Star className="h-4 w-4" />
            {isBn ? "রিভিউ লিখুন" : "Write Review"}
          </Button>
          <Button
            variant={activeTab === "profile" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("profile")}
            className="gap-1.5 rounded-xl"
          >
            <UserIcon className="h-4 w-4" />
            {isBn ? "প্রোফাইল" : "Profile Settings"}
          </Button>
        </div>

      {activeTab === "downloads" && (
        <div className="grid gap-4 md:grid-cols-2">
          {downloads.length === 0 ? (
            <Card className="md:col-span-2">
              <CardContent className="py-10 text-center text-slate-500">
                {isBn ? "এখনো কোনো ডাউনলোডযোগ্য পণ্য নেই।" : "No digital downloads available yet."}
              </CardContent>
            </Card>
          ) : (
            downloads.map((dl) => {
              const expired = new Date(dl.expiresAt).getTime() <= Date.now();
              const exhausted = dl.remainingDownloads <= 0;
              const disabled = dl.isRevoked || expired || exhausted;

              return (
                <Card key={dl.id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-base">
                          {dl.product ? (isBn ? dl.product.titleBn : dl.product.title) : "Digital Item"}
                        </CardTitle>
                        <CardDescription>Order #{dl.orderNumber}</CardDescription>
                      </div>
                      <Badge variant={disabled ? "destructive" : "secondary"}>
                        {formatExpiryCountdown(dl.expiresAt, isBn)}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span>
                        {isBn ? "বাকি ডাউনলোড:" : "Remaining Downloads:"}{" "}
                        <strong>
                          {dl.remainingDownloads} / {dl.maxDownloads}
                        </strong>
                      </span>
                      {dl.isRevoked && <Badge variant="destructive">Revoked</Badge>}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        disabled={disabled}
                        onClick={() => handleDownloadNow(dl.id)}
                        className="gap-1.5" variant="default"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {isBn ? "ডাউনলোড করুন" : "Download File"}
                      </Button>

                      {(expired || exhausted || dl.regenerationStatus !== "none") && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={dl.regenerationStatus === "requested"}
                          onClick={() => handleRequestRegeneration(dl.id)}
                          className="gap-1.5"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          {dl.regenerationStatus === "requested"
                            ? isBn
                              ? "অনুরোধ পেন্ডিং"
                              : "Regeneration Requested"
                            : isBn
                              ? "নতুন লিংক অনুরোধ"
                              : "Request Regeneration"}
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      )}

      {activeTab === "orders" && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-slate-500">
                {isBn ? "কোনো অর্ডার পাওয়া যায়নি।" : "You have no orders yet."}
              </CardContent>
            </Card>
          ) : (
            orders.map((order) => (
              <Card key={order._id}>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">#{order.orderNumber}</CardTitle>
                      <CardDescription>
                        {new Date(order.createdAt).toLocaleDateString()} • {order.paymentMethod}
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={order.paymentStatus === "paid" ? "default" : "secondary"}>
                        {order.paymentStatus}
                      </Badge>
                      <Badge variant="outline">{order.orderStatus}</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <ul className="space-y-1 text-sm text-slate-700">
                    {order.items.map((item, idx) => (
                      <li key={`${order._id}-${idx}`} className="flex justify-between">
                        <span>{item.title}</span>
                        <span>৳{item.price}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <span className="font-semibold text-slate-900">
                      {isBn ? "মোট:" : "Total:"} ৳{order.totalAmount}
                    </span>
                    <a
                      href={`/api/v1/account/orders/${order.orderNumber}/receipt`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button size="sm" variant="outline" className="gap-1.5">
                        <FileText className="h-3.5 w-3.5" />
                        {isBn ? "পিডিএফ রসিদ" : "Download PDF Receipt"}
                      </Button>
                    </a>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {activeTab === "reviews" && (
        <Card className="max-w-xl">
          <CardHeader>
            <CardTitle>{isBn ? "ভেরিফায়েড রিভিউ দিন" : "Submit a Verified Review"}</CardTitle>
            <CardDescription>
              {isBn
                ? "আপনার কেনা পণ্যের ওপর আপনার অভিজ্ঞতা শেয়ার করুন।"
                : "Share feedback on products from your verified paid orders."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {paidOrders.length === 0 ? (
              <p className="text-sm text-slate-500">
                {isBn
                  ? "রিভিউ দেওয়ার জন্য কমপক্ষে একটি পেইড অর্ডার থাকতে হবে।"
                  : "You need at least one paid order to leave a verified review."}
              </p>
            ) : (
              <form onSubmit={handleSubmitReview} className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {isBn ? "পণ্য নির্বাচন করুন" : "Select Purchased Product"}
                  </label>
                  <select
                    required
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-800 focus:border-slate-400 focus:bg-white focus:outline-none"
                    value={reviewOrderId && reviewProductId ? `${reviewOrderId}:${reviewProductId}` : ""}
                    onChange={(e) => {
                      const [oid, pid] = e.target.value.split(":");
                      setReviewOrderId(oid || "");
                      setReviewProductId(pid || "");
                    }}
                  >
                    <option value="">{isBn ? "-- পণ্য বেছে নিন --" : "-- Choose product --"}</option>
                    {paidOrders.flatMap((o) =>
                      o.items.map((item) => (
                        <option key={`${o._id}:${item.productId}`} value={`${o._id}:${item.productId}`}>
                          {item.title} (#{o.orderNumber})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {isBn ? "রেটিং (১-৫)" : "Rating (1-5)"}
                  </label>
                  <select
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-800 focus:border-slate-400 focus:bg-white focus:outline-none"
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} ★
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {isBn ? "মতামত" : "Your Review"}
                  </label>
                  <textarea
                    required
                    minLength={3}
                    rows={4}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-800 focus:border-slate-400 focus:bg-white focus:outline-none"
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder={isBn ? "আপনার অভিজ্ঞতা লিখুন..." : "Write your honest review..."}
                  />
                </div>

                <Button type="submit" disabled={submitting}>
                  {isBn ? "রিভিউ জমা দিন" : "Submit Review"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "profile" && (
        <Card className="max-w-xl">
          <CardHeader>
            <CardTitle>{isBn ? "প্রোফাইল ও প্রিফারেন্স" : "Profile & Preferences"}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isBn ? "নাম" : "Name"}
                </label>
                <Input required value={editName} onChange={(e) => setEditName(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isBn ? "ফোন" : "Phone"}
                </label>
                <Input required value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isBn ? "পছন্দের ভাষা" : "Preferred Language"}
                </label>
                <select
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-800 focus:border-slate-400 focus:bg-white focus:outline-none"
                  value={editLocale}
                  onChange={(e) => setEditLocale(e.target.value as "en" | "bn")}
                >
                  <option value="en">English</option>
                  <option value="bn">বাংলা</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={editMarketing}
                  onChange={(e) => setEditMarketing(e.target.checked)}
                />
                {isBn
                  ? "মার্কেটিং ও প্রমোশনাল ইমেইল পেতে চাই"
                  : "Receive marketing & promotional emails"}
              </label>
              <Button type="submit" disabled={submitting}>
                {isBn ? "পরিবর্তন সংরক্ষণ করুন" : "Save Changes"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
      </div>
    </div>
  );
}
