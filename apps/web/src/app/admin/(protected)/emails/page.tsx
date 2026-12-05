"use client";

import React, { useCallback, useEffect, useState } from "react";
import { emailTriggerKeys, type EmailTriggerKey } from "@digital-product/shared";
import {
  Code2,
  Eye,
  Loader2,
  Mail,
  Monitor,
  RefreshCw,
  Save,
  Send,
  Smartphone,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";

interface EmailLogRow {
  _id: string;
  recipientEmail: string;
  triggerKey: string;
  subject: string;
  status: string;
  createdAt: string;
}

const TEMPLATE_VARIABLES = [
  "{{customerName}}",
  "{{orderNumber}}",
  "{{totalAmount}}",
  "{{downloadUrl}}",
  "{{productTitle}}",
];

export default function AdminEmailsPage() {
  const { toast } = useToast();
  const [triggerKey, setTriggerKey] = useState<EmailTriggerKey>("order_confirmation");
  const [langTab, setLangTab] = useState("en");
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");

  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [subjectBn, setSubjectBn] = useState("");
  const [htmlBody, setHtmlBody] = useState("");
  const [htmlBodyBn, setHtmlBodyBn] = useState("");
  const [testEmail, setTestEmail] = useState("");
  const [logs, setLogs] = useState<EmailLogRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);

  const loadTemplateAndLogs = useCallback(async () => {
    setLoading(true);
    try {
      const [tplRes, logsRes] = await Promise.all([
        fetch(`/api/v1/admin/email-templates/${triggerKey}`),
        fetch("/api/v1/admin/email-logs?limit=20"),
      ]);

      const tplJson = (await tplRes.json()) as {
        success: boolean;
        data?: {
          template: {
            name: string;
            subject: string;
            subjectBn?: string;
            htmlBody: string;
            htmlBodyBn?: string;
          };
        };
      };
      if (tplJson.success && tplJson.data) {
        const t = tplJson.data.template;
        setName(t.name);
        setSubject(t.subject);
        setSubjectBn(t.subjectBn || "");
        setHtmlBody(t.htmlBody);
        setHtmlBodyBn(t.htmlBodyBn || "");
      }

      const logsJson = (await logsRes.json()) as {
        success: boolean;
        data?: { items: EmailLogRow[] };
      };
      if (logsJson.success && logsJson.data) setLogs(logsJson.data.items);
    } finally {
      setLoading(false);
    }
  }, [triggerKey]);

  useEffect(() => {
    void loadTemplateAndLogs();
  }, [loadTemplateAndLogs]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/admin/email-templates/${triggerKey}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          subject,
          subjectBn,
          htmlBody,
          htmlBodyBn,
          isEnabled: true,
        }),
      });
      const json = (await res.json()) as { success: boolean; error?: { message: string } };
      if (json.success) {
        toast({ title: "Template saved & Handlebars syntax verified" });
      } else {
        toast({ title: json.error?.message || "Save failed", variant: "destructive" });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    if (!testEmail) return;
    setSendingTest(true);
    try {
      const res = await fetch(`/api/v1/admin/email-templates/${triggerKey}/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientEmail: testEmail,
          locale: langTab === "bn" ? "bn" : "en",
        }),
      });
      const json = (await res.json()) as { success: boolean; error?: { message: string } };
      if (json.success) {
        toast({ title: `Test email sent to ${testEmail}` });
        void loadTemplateAndLogs();
      } else {
        toast({ title: json.error?.message || "Test send failed", variant: "destructive" });
      }
    } finally {
      setSendingTest(false);
    }
  };

  const handleInsertVariable = (variable: string) => {
    if (langTab === "bn") {
      setHtmlBodyBn((prev) => `${prev}${prev ? " " : ""}${variable}`);
    } else {
      setHtmlBody((prev) => `${prev}${prev ? " " : ""}${variable}`);
    }
    toast({ title: `Inserted ${variable}` });
  };

  const sentCount = logs.filter((l) => l.status === "sent").length;
  const failedCount = logs.filter((l) => l.status !== "sent").length;
  const activeSubject = langTab === "bn" && subjectBn ? subjectBn : subject;
  const activeHtml = langTab === "bn" && htmlBodyBn ? htmlBodyBn : htmlBody;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Custom HTML Email Studio
          </h1>
          <p className="text-sm text-slate-500">
            Design bilingual Handlebars email templates with live desktop &amp; mobile previews
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <select
            value={triggerKey}
            onChange={(e) => setTriggerKey(e.target.value as EmailTriggerKey)}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-800 outline-none transition focus:border-indigo-500 sm:w-auto"
          >
            {emailTriggerKeys.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadTemplateAndLogs()}
            disabled={loading}
            className="h-10 gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Pastel Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-[#EFF4FE] p-4">
          <p className="text-xs font-medium text-slate-600">Active Trigger</p>
          <p className="mt-1.5 truncate font-mono text-base font-extrabold text-slate-900">
            {triggerKey}
          </p>
          <p className="mt-1 text-xs text-indigo-700">{name || "Transactional template"}</p>
        </div>

        <div className="rounded-2xl bg-[#ECFDF5] p-4">
          <p className="text-xs font-medium text-slate-600">Delivered (Recent 20)</p>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-700">{sentCount}</p>
          <p className="mt-1 text-xs text-slate-500">Successful dispatches</p>
        </div>

        <div className="rounded-2xl bg-[#FDF2F4] p-4">
          <p className="text-xs font-medium text-slate-600">Failed / Bounced</p>
          <p className="mt-1.5 text-2xl font-extrabold text-rose-700">{failedCount}</p>
          <p className="mt-1 text-xs text-slate-500">Needs attention if &gt; 0</p>
        </div>

        <div className="rounded-2xl bg-[#FDF3EA] p-4">
          <p className="text-xs font-medium text-slate-600">Available Triggers</p>
          <p className="mt-1.5 text-2xl font-extrabold text-amber-800">
            {emailTriggerKeys.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">EN + BN bilingual support</p>
        </div>
      </div>

      {/* Editor + Live Preview */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="min-w-0 rounded-2xl border-slate-100 shadow-xs">
          <CardHeader className="pb-3">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Code2 className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <CardTitle className="text-base font-bold text-slate-900">
                  Template Editor ({triggerKey})
                </CardTitle>
                <p className="text-xs text-slate-500">
                  Edit English &amp; Bangla subjects and HTML with Handlebars variables
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <Tabs value={langTab} onValueChange={setLangTab}>
              <TabsList>
                <TabsTrigger value="en">English (EN)</TabsTrigger>
                <TabsTrigger value="bn">Bangla (BN)</TabsTrigger>
              </TabsList>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500">Insert variable:</span>
                {TEMPLATE_VARIABLES.map((variable) => (
                  <button
                    key={variable}
                    type="button"
                    onClick={() => handleInsertVariable(variable)}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                  >
                    {variable}
                  </button>
                ))}
              </div>

              <TabsContent value="en" className="space-y-3">
                <div>
                  <Label>Subject (EN)</Label>
                  <Input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Your order #{{orderNumber}} is confirmed"
                  />
                </div>
                <div>
                  <Label>HTML Body (EN)</Label>
                  <textarea
                    rows={12}
                    value={htmlBody}
                    onChange={(e) => setHtmlBody(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs leading-relaxed text-slate-100 outline-none transition focus:border-indigo-500"
                  />
                </div>
              </TabsContent>

              <TabsContent value="bn" className="space-y-3">
                <div>
                  <Label>Subject (BN)</Label>
                  <Input
                    value={subjectBn}
                    onChange={(e) => setSubjectBn(e.target.value)}
                    placeholder="আপনার অর্ডার #{{orderNumber}} নিশ্চিত হয়েছে"
                  />
                </div>
                <div>
                  <Label>HTML Body (BN)</Label>
                  <textarea
                    rows={12}
                    value={htmlBodyBn}
                    onChange={(e) => setHtmlBodyBn(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs leading-relaxed text-slate-100 outline-none transition focus:border-indigo-500"
                  />
                </div>
              </TabsContent>
            </Tabs>

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              <Button
                onClick={() => void handleSave()}
                disabled={saving}
                className="gap-1.5"
                variant="default"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {saving ? "Saving..." : "Save Template"}
              </Button>
              <Input
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="test@example.com"
                className="w-full sm:w-48"
              />
              <Button
                variant="outline"
                onClick={() => void handleSendTest()}
                disabled={sendingTest || !testEmail}
                className="gap-1.5"
              >
                {sendingTest ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {sendingTest ? "Sending..." : "Send Test"}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0 rounded-2xl border-slate-100 shadow-xs">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Eye className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <CardTitle className="text-base font-bold text-slate-900">
                    Sandboxed Live Preview
                  </CardTitle>
                  <p className="text-xs text-slate-500">
                    Previewing {langTab === "bn" ? "Bangla (BN)" : "English (EN)"} layout
                  </p>
                </div>
              </div>

              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={() => setPreviewMode("desktop")}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    previewMode === "desktop"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode("mobile")}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    previewMode === "mobile"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Mobile
                </button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs">
              <span className="font-semibold text-slate-500">Subject: </span>
              <span className="font-semibold text-slate-900">
                {activeSubject || "(No subject set)"}
              </span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-100/70 p-3">
              <iframe
                title="Email Live Preview"
                sandbox=""
                srcDoc={activeHtml}
                className={`h-[430px] w-full rounded-lg border border-slate-200 bg-white transition-all ${
                  previewMode === "mobile" ? "mx-auto max-w-[375px]" : ""
                }`}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Email Logs */}
      <div className="space-y-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
            <Mail className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Recent Email Logs</h2>
            <p className="text-xs text-slate-500">Latest 20 transactional email deliveries</p>
          </div>
        </div>

        <Table className="min-w-[600px]">
          <TableHeader>
            <TableRow>
              <TableHead>Recipient</TableHead>
              <TableHead>Trigger</TableHead>
              <TableHead>Subject</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Sent At</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-slate-500">
                  No email logs recorded yet.
                </TableCell>
              </TableRow>
            ) : (
              logs.map((l) => (
                <TableRow key={l._id}>
                  <TableCell className="font-medium text-slate-900">{l.recipientEmail}</TableCell>
                  <TableCell className="font-mono text-xs text-slate-600">
                    {l.triggerKey}
                  </TableCell>
                  <TableCell className="max-w-[240px] truncate text-xs text-slate-700">
                    {l.subject}
                  </TableCell>
                  <TableCell>
                    <Badge variant={l.status === "sent" ? "success" : "destructive"}>
                      {l.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-slate-500">
                    {new Date(l.createdAt).toLocaleString()}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
