"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Save,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";

interface MaskedSettings {
  metaPixelId?: string | null;
  hasCapiAccessToken: boolean;
  testEventCode?: string | null;
  isCapiEnabled: boolean;
  mailTransport: "ses" | "smtp" | "postmark";
  smtpHost?: string | null;
  smtpPort?: number | null;
  smtpUser?: string | null;
  hasSmtpPass: boolean;
  senderName?: string | null;
  senderEmail?: string | null;
  defaultDownloadExpiryHours: number;
  defaultMaxDownloads: number;
  paymentProviders: {
    automated: { uddoktapay: { isEnabled: boolean; baseUrl: string; hasApiKey: boolean } };
    manual: Record<
      string,
      { isEnabled?: boolean; accountNumber?: string; accountType?: string; instructions?: string }
    >;
  };
}

function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-slate-900">{label}</p>
        {description && <p className="text-xs text-slate-500">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
          checked ? "bg-indigo-600" : "bg-slate-300"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}

function SecretInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input
        type={visible ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="pr-10"
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide secret" : "Show secret"}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export default function AdminSettingsPage() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<MaskedSettings | null>(null);
  const [saving, setSaving] = useState(false);

  const [metaPixelId, setMetaPixelId] = useState("");
  const [capiAccessToken, setCapiAccessToken] = useState("");
  const [testEventCode, setTestEventCode] = useState("");
  const [isCapiEnabled, setIsCapiEnabled] = useState(false);

  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [senderName, setSenderName] = useState("");
  const [senderEmail, setSenderEmail] = useState("");

  const [uddoktaEnabled, setUddoktaEnabled] = useState(false);
  const [uddoktaBaseUrl, setUddoktaBaseUrl] = useState("https://sandbox.uddoktapay.com");
  const [uddoktaApiKey, setUddoktaApiKey] = useState("");
  const [bkashNumber, setBkashNumber] = useState("");
  const [nagadNumber, setNagadNumber] = useState("");

  const [expiryHours, setExpiryHours] = useState("48");
  const [maxDownloads, setMaxDownloads] = useState("5");

  useEffect(() => {
    void fetch("/api/v1/admin/settings")
      .then((r) => r.json())
      .then((j: { success: boolean; data?: MaskedSettings }) => {
        if (j.success && j.data) {
          const s = j.data;
          setSettings(s);
          setMetaPixelId(s.metaPixelId || "");
          setTestEventCode(s.testEventCode || "");
          setIsCapiEnabled(s.isCapiEnabled);
          setSmtpHost(s.smtpHost || "");
          setSmtpPort(String(s.smtpPort || 587));
          setSmtpUser(s.smtpUser || "");
          setSenderName(s.senderName || "");
          setSenderEmail(s.senderEmail || "");
          setUddoktaEnabled(s.paymentProviders.automated.uddoktapay.isEnabled);
          setUddoktaBaseUrl(
            s.paymentProviders.automated.uddoktapay.baseUrl || "https://sandbox.uddoktapay.com"
          );
          setBkashNumber(s.paymentProviders.manual?.bkash?.accountNumber || "");
          setNagadNumber(s.paymentProviders.manual?.nagad?.accountNumber || "");
          setExpiryHours(String(s.defaultDownloadExpiryHours));
          setMaxDownloads(String(s.defaultMaxDownloads));
        }
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/v1/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          metaPixelId: metaPixelId || null,
          ...(capiAccessToken ? { capiAccessToken } : {}),
          testEventCode: testEventCode || null,
          isCapiEnabled,
          smtpHost: smtpHost || null,
          smtpPort: Number(smtpPort),
          smtpUser: smtpUser || null,
          ...(smtpPass ? { smtpPass } : {}),
          senderName: senderName || null,
          senderEmail: senderEmail || null,
          defaultDownloadExpiryHours: Number(expiryHours),
          defaultMaxDownloads: Number(maxDownloads),
          paymentProviders: {
            automated: {
              uddoktapay: {
                isEnabled: uddoktaEnabled,
                baseUrl: uddoktaBaseUrl,
                ...(uddoktaApiKey ? { apiKey: uddoktaApiKey } : {}),
              },
            },
            manual: {
              bkash: {
                isEnabled: Boolean(bkashNumber),
                accountNumber: bkashNumber,
                accountType: "personal",
              },
              nagad: {
                isEnabled: Boolean(nagadNumber),
                accountNumber: nagadNumber,
                accountType: "personal",
              },
            },
          },
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: MaskedSettings;
        error?: { message: string };
      };
      if (json.success && json.data) {
        setSettings(json.data);
        setCapiAccessToken("");
        setSmtpPass("");
        setUddoktaApiKey("");
        toast({ title: "Settings encrypted & saved" });
      } else {
        toast({ title: json.error?.message || "Save failed", variant: "destructive" });
      }
    } finally {
      setSaving(false);
    }
  };

  const manualMfsCount = [bkashNumber, nagadNumber].filter((v) => v.trim().length > 0).length;

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Integrations &amp; Settings
          </h1>
          <p className="text-sm text-slate-500">
            Configure payment gateways, Meta CAPI tracking, mail delivery, and download limits
          </p>
        </div>
        <Button type="submit" disabled={saving} className="gap-2">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? "Saving..." : "Save All Settings"}
        </Button>
      </div>

      {/* Pastel Status Summary Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-[#ECFDF5] p-4">
          <p className="text-xs font-medium text-slate-600">Automated Gateway</p>
          <p className="mt-1.5 text-xl font-extrabold text-slate-900">
            {uddoktaEnabled ? "UddoktaPay Active" : "Disabled"}
          </p>
          <p className="mt-1 text-xs text-emerald-700">
            {settings?.paymentProviders.automated.uddoktapay.hasApiKey
              ? "API key encrypted"
              : "No API key saved"}
          </p>
        </div>

        <div className="rounded-2xl bg-[#FDF3EA] p-4">
          <p className="text-xs font-medium text-slate-600">Manual MFS Channels</p>
          <p className="mt-1.5 text-xl font-extrabold text-slate-900">
            {manualMfsCount} / 2 Active
          </p>
          <p className="mt-1 text-xs text-amber-800">
            {bkashNumber ? "bKash" : "bKash off"} · {nagadNumber ? "Nagad" : "Nagad off"}
          </p>
        </div>

        <div className="rounded-2xl bg-[#EFF4FE] p-4">
          <p className="text-xs font-medium text-slate-600">Meta Pixel &amp; CAPI</p>
          <p className="mt-1.5 text-xl font-extrabold text-slate-900">
            {isCapiEnabled ? "CAPI Enabled" : "Pixel Only"}
          </p>
          <p className="mt-1 text-xs text-indigo-700">
            {metaPixelId ? `Pixel #${metaPixelId}` : "Pixel ID not set"}
          </p>
        </div>

        <div className="rounded-2xl bg-[#EEF7EE] p-4">
          <p className="text-xs font-medium text-slate-600">Download Policy</p>
          <p className="mt-1.5 text-xl font-extrabold text-slate-900">
            {expiryHours}h · {maxDownloads}x
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {smtpHost ? `Mail: ${smtpHost}` : "Mail host not configured"}
          </p>
        </div>
      </div>

      {/* Settings Cards */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Payments */}
        <Card className="min-w-0 rounded-2xl border-slate-100 shadow-xs">
          <CardHeader className="pb-3">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <CreditCard className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <CardTitle className="text-base font-bold text-slate-900">
                  Bangladesh Payments
                </CardTitle>
                <p className="text-xs text-slate-500">
                  UddoktaPay automated checkout and personal MFS numbers
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <ToggleSwitch
              checked={uddoktaEnabled}
              onChange={setUddoktaEnabled}
              label="UddoktaPay Automated Gateway"
              description="Accept instant bKash, Nagad & card payments"
            />
            <div>
              <Label>UddoktaPay Base URL</Label>
              <Input
                value={uddoktaBaseUrl}
                onChange={(e) => setUddoktaBaseUrl(e.target.value)}
                placeholder="https://sandbox.uddoktapay.com"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <Label className="mb-0">UddoktaPay API Key</Label>
                {settings?.paymentProviders.automated.uddoktapay.hasApiKey && (
                  <Badge variant="success" className="gap-1 text-[10px]">
                    <Lock className="h-2.5 w-2.5" />
                    Encrypted
                  </Badge>
                )}
              </div>
              <SecretInput
                value={uddoktaApiKey}
                onChange={setUddoktaApiKey}
                placeholder="Leave blank to keep existing"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Manual bKash Number</Label>
                <Input
                  value={bkashNumber}
                  onChange={(e) => setBkashNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                />
              </div>
              <div>
                <Label>Manual Nagad Number</Label>
                <Input
                  value={nagadNumber}
                  onChange={(e) => setNagadNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Meta Pixel & CAPI */}
        <Card className="min-w-0 rounded-2xl border-slate-100 shadow-xs">
          <CardHeader className="pb-3">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Activity className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <CardTitle className="text-base font-bold text-slate-900">
                  Meta Pixel &amp; Conversions API (CAPI)
                </CardTitle>
                <p className="text-xs text-slate-500">
                  Server-side event deduplication and ad attribution
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <ToggleSwitch
              checked={isCapiEnabled}
              onChange={setIsCapiEnabled}
              label="Server-Side CAPI Dispatch"
              description="Send Purchase & InitiateCheckout events via server"
            />
            <div>
              <Label>Meta Pixel ID</Label>
              <Input
                value={metaPixelId}
                onChange={(e) => setMetaPixelId(e.target.value)}
                placeholder="e.g. 123456789012345"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <Label className="mb-0">CAPI Access Token</Label>
                {settings?.hasCapiAccessToken && (
                  <Badge variant="success" className="gap-1 text-[10px]">
                    <Lock className="h-2.5 w-2.5" />
                    Encrypted
                  </Badge>
                )}
              </div>
              <SecretInput
                value={capiAccessToken}
                onChange={setCapiAccessToken}
                placeholder="Leave blank to keep existing"
              />
            </div>
            <div>
              <Label>Test Event Code (Optional)</Label>
              <Input
                value={testEventCode}
                onChange={(e) => setTestEventCode(e.target.value)}
                placeholder="TEST12345"
              />
            </div>
          </CardContent>
        </Card>

        {/* Custom Mail Engine */}
        <Card className="min-w-0 rounded-2xl border-slate-100 shadow-xs">
          <CardHeader className="pb-3">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <Mail className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <CardTitle className="text-base font-bold text-slate-900">
                  Custom Mail Engine (SMTP / SES / Postmark)
                </CardTitle>
                <p className="text-xs text-slate-500">
                  Transactional order receipts and digital download delivery
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>SMTP Host</Label>
                <Input
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                  placeholder="smtp.resend.com"
                />
              </div>
              <div>
                <Label>SMTP Port</Label>
                <Input
                  type="number"
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(e.target.value)}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>SMTP User</Label>
                <Input value={smtpUser} onChange={(e) => setSmtpUser(e.target.value)} />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <Label className="mb-0">SMTP Password</Label>
                  {settings?.hasSmtpPass && (
                    <Badge variant="success" className="gap-1 text-[10px]">
                      <Lock className="h-2.5 w-2.5" />
                      Encrypted
                    </Badge>
                  )}
                </div>
                <SecretInput
                  value={smtpPass}
                  onChange={setSmtpPass}
                  placeholder="Leave blank to keep existing"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Sender Name</Label>
                <Input
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Digital Product Store"
                />
              </div>
              <div>
                <Label>Sender Email</Label>
                <Input
                  type="email"
                  value={senderEmail}
                  onChange={(e) => setSenderEmail(e.target.value)}
                  placeholder="no-reply@yourdomain.com"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Secure Download Defaults */}
        <Card className="min-w-0 rounded-2xl border-slate-100 shadow-xs">
          <CardHeader className="pb-3">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Download className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <CardTitle className="text-base font-bold text-slate-900">
                  Secure Download Defaults
                </CardTitle>
                <p className="text-xs text-slate-500">
                  Default signed-URL expiration and per-order download quota
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Token Expiry (Hours)</Label>
                <Input
                  type="number"
                  min={1}
                  value={expiryHours}
                  onChange={(e) => setExpiryHours(e.target.value)}
                />
              </div>
              <div>
                <Label>Max Downloads Per Purchase</Label>
                <Input
                  type="number"
                  min={1}
                  value={maxDownloads}
                  onChange={(e) => setMaxDownloads(e.target.value)}
                />
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs text-slate-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <p>
                All sensitive API keys and SMTP credentials are encrypted at rest before saving and
                are masked when fetched by the admin dashboard.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </form>
  );
}
