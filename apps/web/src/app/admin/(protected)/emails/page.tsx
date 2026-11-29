"use client";

import React, { useEffect, useState, useCallback } from "react";
import { emailTriggerKeys, type EmailTriggerKey } from "@digital-product/shared";
import { Send, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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

export default function AdminEmailsPage() {
  const { toast } = useToast();
  const [triggerKey, setTriggerKey] = useState<EmailTriggerKey>("order_confirmation");
  const [langTab, setLangTab] = useState("en");

  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [subjectBn, setSubjectBn] = useState("");
  const [htmlBody, setHtmlBody] = useState("");
  const [htmlBodyBn, setHtmlBodyBn] = useState("");
  const [testEmail, setTestEmail] = useState("");
  const [logs, setLogs] = useState<EmailLogRow[]>([]);

  const loadTemplateAndLogs = useCallback(async () => {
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

    const logsJson = (await logsRes.json()) as { success: boolean; data?: { items: EmailLogRow[] } };
    if (logsJson.success && logsJson.data) setLogs(logsJson.data.items);
  }, [triggerKey]);

  useEffect(() => {
    void loadTemplateAndLogs();
  }, [loadTemplateAndLogs]);

  const handleSave = async () => {
    const res = await fetch(`/api/v1/admin/email-templates/${triggerKey}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, subject, subjectBn, htmlBody, htmlBodyBn, isEnabled: true }),
    });
    const json = (await res.json()) as { success: boolean; error?: { message: string } };
    if (json.success) {
      toast({ title: "Template saved & Handlebars syntax verified" });
    } else {
      toast({ title: json.error?.message || "Save failed", variant: "destructive" });
    }
  };

  const handleSendTest = async () => {
    if (!testEmail) return;
    const res = await fetch(`/api/v1/admin/email-templates/${triggerKey}/test`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recipientEmail: testEmail, locale: langTab === "bn" ? "bn" : "en" }),
    });
    const json = (await res.json()) as { success: boolean; error?: { message: string } };
    if (json.success) {
      toast({ title: `Test email sent to ${testEmail}` });
      void loadTemplateAndLogs();
    } else {
      toast({ title: json.error?.message || "Test send failed", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Custom HTML Email Studio</h1>
        <select
          value={triggerKey}
          onChange={(e) => setTriggerKey(e.target.value as EmailTriggerKey)}
          className="rounded-md border bg-white px-3 py-2 text-sm font-medium"
        >
          {emailTriggerKeys.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Editor ({triggerKey})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Tabs value={langTab} onValueChange={setLangTab}>
              <TabsList>
                <TabsTrigger value="en">English (EN)</TabsTrigger>
                <TabsTrigger value="bn">Bangla (BN)</TabsTrigger>
              </TabsList>

              <TabsContent value="en" className="space-y-3">
                <div>
                  <Label>Subject (EN)</Label>
                  <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
                </div>
                <div>
                  <Label>HTML Body (EN)</Label>
                  <textarea
                    rows={12}
                    value={htmlBody}
                    onChange={(e) => setHtmlBody(e.target.value)}
                    className="w-full rounded-md border p-2 font-mono text-xs"
                  />
                </div>
              </TabsContent>

              <TabsContent value="bn" className="space-y-3">
                <div>
                  <Label>Subject (BN)</Label>
                  <Input value={subjectBn} onChange={(e) => setSubjectBn(e.target.value)} />
                </div>
                <div>
                  <Label>HTML Body (BN)</Label>
                  <textarea
                    rows={12}
                    value={htmlBodyBn}
                    onChange={(e) => setHtmlBodyBn(e.target.value)}
                    className="w-full rounded-md border p-2 font-mono text-xs"
                  />
                </div>
              </TabsContent>
            </Tabs>

            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={() => void handleSave()} className="gap-1.5 bg-emerald-600 hover:bg-emerald-700">
                <Save className="h-4 w-4" />
                Save Template
              </Button>
              <Input
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="test@example.com"
                className="w-48"
              />
              <Button variant="outline" onClick={() => void handleSendTest()} className="gap-1.5">
                <Send className="h-4 w-4" />
                Send Test
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sandboxed Live Preview</CardTitle>
          </CardHeader>
          <CardContent>
            <iframe
              title="Email Live Preview"
              sandbox=""
              srcDoc={langTab === "bn" && htmlBodyBn ? htmlBodyBn : htmlBody}
              className="h-[420px] w-full rounded-md border bg-white"
            />
          </CardContent>
        </Card>
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Recent Email Logs</h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Recipient</TableHead>
              <TableHead>Trigger</TableHead>
              <TableHead>Subject</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.map((l) => (
              <TableRow key={l._id}>
                <TableCell>{l.recipientEmail}</TableCell>
                <TableCell className="font-mono text-xs">{l.triggerKey}</TableCell>
                <TableCell className="text-xs">{l.subject}</TableCell>
                <TableCell>
                  <Badge variant={l.status === "sent" ? "success" : "destructive"}>{l.status}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
