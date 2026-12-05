"use client";

import React, { useEffect, useState, useCallback } from "react";
import { RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";

interface FunnelItem {
  eventName: string;
  uniqueUsers: number;
  totalEvents: number;
}

interface CapiLogRow {
  _id: string;
  eventName: string;
  eventId: string;
  status: string;
  createdAt: string;
}

export default function AdminTrackingPage() {
  const { toast } = useToast();
  const [funnel, setFunnel] = useState<FunnelItem[]>([]);
  const [logs, setLogs] = useState<CapiLogRow[]>([]);
  const [dlqJobId, setDlqJobId] = useState("");
  const [dlqQueue, setDlqQueue] = useState<"capi" | "email">("capi");

  const loadTracking = useCallback(async () => {
    const [fRes, lRes] = await Promise.all([
      fetch("/api/v1/admin/tracking/funnel"),
      fetch("/api/v1/admin/tracking/capi-logs?limit=25"),
    ]);
    const fJson = (await fRes.json()) as { success: boolean; data?: { funnel: FunnelItem[] } };
    const lJson = (await lRes.json()) as { success: boolean; data?: { items: CapiLogRow[] } };
    if (fJson.success && fJson.data) setFunnel(fJson.data.funnel);
    if (lJson.success && lJson.data) setLogs(lJson.data.items);
  }, []);

  useEffect(() => {
    void loadTracking();
  }, [loadTracking]);

  const handleDlqRetry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dlqJobId.trim()) return;
    const res = await fetch(`/api/v1/admin/queues/dlq/${encodeURIComponent(dlqJobId.trim())}/retry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ queue: dlqQueue }),
    });
    const json = (await res.json()) as { success: boolean; error?: { message: string } };
    if (json.success) {
      toast({ title: `Re-enqueued DLQ job ${dlqJobId}` });
      setDlqJobId("");
    } else {
      toast({ title: json.error?.message || "Retry failed", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">First-Party Tracking &amp; Meta CAPI</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {funnel.map((f, idx) => {
          const pastelClasses = [
            "bg-[#FDF3EA]",
            "bg-[#EEF7EE]",
            "bg-[#EFF4FE]",
            "bg-[#ECFDF5]",
            "bg-[#FDF2F4]",
          ];
          return (
            <div key={f.eventName} className={`rounded-2xl p-5 ${pastelClasses[idx % 5]}`}>
              <p className="text-xs font-semibold uppercase text-slate-600">{f.eventName}</p>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">{f.totalEvents}</p>
              <p className="mt-1 text-xs text-slate-500">{f.uniqueUsers} unique sessions</p>
            </div>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">BullMQ Dead-Letter Queue (DLQ) Retry</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleDlqRetry} className="flex flex-wrap gap-2">
            <select
              value={dlqQueue}
              onChange={(e) => setDlqQueue(e.target.value as "capi" | "email")}
              className="w-full rounded-md border px-3 py-2 text-sm sm:w-auto"
            >
              <option value="capi">capi-dispatch</option>
              <option value="email">email-dispatch</option>
            </select>
            <Input
              value={dlqJobId}
              onChange={(e) => setDlqJobId(e.target.value)}
              placeholder="BullMQ Job ID"
              className="w-full sm:w-64"
            />
            <Button type="submit" variant="outline" className="gap-1.5">
              <RefreshCw className="h-4 w-4" />
              Retry Job
            </Button>
          </form>
        </CardContent>
      </Card>

      <Table className="min-w-[560px]">
        <TableHeader>
          <TableRow>
            <TableHead>Event</TableHead>
            <TableHead>Event ID (Dedup)</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Timestamp</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {logs.map((l) => (
            <TableRow key={l._id}>
              <TableCell className="font-semibold">{l.eventName}</TableCell>
              <TableCell className="font-mono text-xs">{l.eventId}</TableCell>
              <TableCell>
                <Badge variant={l.status === "sent" ? "success" : "destructive"}>{l.status}</Badge>
              </TableCell>
              <TableCell className="text-xs text-slate-500">
                {new Date(l.createdAt).toLocaleString()}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
