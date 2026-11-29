"use client";

import React, { useEffect, useState } from "react";
import { Save } from "lucide-react";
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

export default function AdminSettingsPage() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<MaskedSettings | null>(null);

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
          setUddoktaBaseUrl(s.paymentProviders.automated.uddoktapay.baseUrl || "https://sandbox.uddoktapay.com");
          setBkashNumber(s.paymentProviders.manual?.bkash?.accountNumber || "");
          setNagadNumber(s.paymentProviders.manual?.nagad?.accountNumber || "");
          setExpiryHours(String(s.defaultDownloadExpiryHours));
          setMaxDownloads(String(s.defaultMaxDownloads));
        }
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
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
            bkash: { isEnabled: Boolean(bkashNumber), accountNumber: bkashNumber, accountType: "personal" },
            nagad: { isEnabled: Boolean(nagadNumber), accountNumber: nagadNumber, accountType: "personal" },
          },
        },
      }),
    });
    const json = (await res.json()) as { success: boolean; data?: MaskedSettings; error?: { message: string } };
    if (json.success && json.data) {
      setSettings(json.data);
      setCapiAccessToken("");
      setSmtpPass("");
      setUddoktaApiKey("");
      toast({ title: "Settings encrypted & saved" });
    } else {
      toast({ title: json.error?.message || "Save failed", variant: "destructive" });
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Integrations &amp; Settings</h1>
        <Button type="submit" className="gap-2 bg-emerald-600 hover:bg-emerald-700">
          <Save className="h-4 w-4" />
          Save All Settings
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Bangladesh Payments (UddoktaPay &amp; Manual MFS)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={uddoktaEnabled} onChange={(e) => setUddoktaEnabled(e.target.checked)} />
              Enable UddoktaPay Automated Gateway
            </label>
            <div>
              <Label>UddoktaPay Base URL</Label>
              <Input value={uddoktaBaseUrl} onChange={(e) => setUddoktaBaseUrl(e.target.value)} />
            </div>
            <div>
              <Label>
                UddoktaPay API Key{" "}
                {settings?.paymentProviders.automated.uddoktapay.hasApiKey && (
                  <Badge variant="success" className="ml-1 text-[10px]">Encrypted</Badge>
                )}
              </Label>
              <Input
                type="password"
                value={uddoktaApiKey}
                onChange={(e) => setUddoktaApiKey(e.target.value)}
                placeholder="Leave blank to keep existing"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Manual bKash Number</Label>
                <Input value={bkashNumber} onChange={(e) => setBkashNumber(e.target.value)} />
              </div>
              <div>
                <Label>Manual Nagad Number</Label>
                <Input value={nagadNumber} onChange={(e) => setNagadNumber(e.target.value)} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Meta Pixel &amp; Conversions API (CAPI)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={isCapiEnabled} onChange={(e) => setIsCapiEnabled(e.target.checked)} />
              Enable Server-Side CAPI Dispatch
            </label>
            <div>
              <Label>Meta Pixel ID</Label>
              <Input value={metaPixelId} onChange={(e) => setMetaPixelId(e.target.value)} />
            </div>
            <div>
              <Label>
                CAPI Access Token{" "}
                {settings?.hasCapiAccessToken && (
                  <Badge variant="success" className="ml-1 text-[10px]">Encrypted</Badge>
                )}
              </Label>
              <Input
                type="password"
                value={capiAccessToken}
                onChange={(e) => setCapiAccessToken(e.target.value)}
                placeholder="Leave blank to keep existing"
              />
            </div>
            <div>
              <Label>Test Event Code (Optional)</Label>
              <Input value={testEventCode} onChange={(e) => setTestEventCode(e.target.value)} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Custom Mail Engine (SMTP / AWS SES / Postmark)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>SMTP Host</Label>
                <Input value={smtpHost} onChange={(e) => setSmtpHost(e.target.value)} />
              </div>
              <div>
                <Label>SMTP Port</Label>
                <Input type="number" value={smtpPort} onChange={(e) => setSmtpPort(e.target.value)} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>SMTP User</Label>
                <Input value={smtpUser} onChange={(e) => setSmtpUser(e.target.value)} />
              </div>
              <div>
                <Label>
                  SMTP Password{" "}
                  {settings?.hasSmtpPass && (
                    <Badge variant="success" className="ml-1 text-[10px]">Encrypted</Badge>
                  )}
                </Label>
                <Input
                  type="password"
                  value={smtpPass}
                  onChange={(e) => setSmtpPass(e.target.value)}
                  placeholder="Leave blank to keep existing"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Sender Name</Label>
                <Input value={senderName} onChange={(e) => setSenderName(e.target.value)} />
              </div>
              <div>
                <Label>Sender Email</Label>
                <Input type="email" value={senderEmail} onChange={(e) => setSenderEmail(e.target.value)} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Secure Download Defaults</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Token Expiry (Hours)</Label>
              <Input type="number" min={1} value={expiryHours} onChange={(e) => setExpiryHours(e.target.value)} />
            </div>
            <div>
              <Label>Max Downloads Per Purchase</Label>
              <Input type="number" min={1} value={maxDownloads} onChange={(e) => setMaxDownloads(e.target.value)} />
            </div>
          </CardContent>
        </Card>
      </div>
    </form>
  );
}
