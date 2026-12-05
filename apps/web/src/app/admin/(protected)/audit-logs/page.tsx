"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FileText, Loader2, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface AuditRow {
  _id: string;
  actorId?: { name?: string; email?: string; role?: string };
  actorRole: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  createdAt: string;
}

const QUICK_FILTERS = [
  { label: "All Events", value: "" },
  { label: "Order Approved", value: "ORDER_APPROVED" },
  { label: "Order Rejected", value: "ORDER_REJECTED" },
  { label: "Settings Updated", value: "SETTINGS_UPDATED" },
  { label: "Product Created", value: "PRODUCT_CREATED" },
];

function getActionVariant(action: string): "success" | "destructive" | "default" | "outline" {
  const upper = action.toUpperCase();
  if (upper.includes("APPROVED") || upper.includes("CREATED") || upper.includes("ENABLED")) {
    return "success";
  }
  if (upper.includes("REJECTED") || upper.includes("DELETED") || upper.includes("REVOKED") || upper.includes("REFUND")) {
    return "destructive";
  }
  if (upper.includes("UPDATED")) {
    return "default";
  }
  return "outline";
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [actionFilter, setActionFilter] = useState("");
  const [loading, setLoading] = useState(false);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const qs = actionFilter.trim()
        ? `?action=${encodeURIComponent(actionFilter.trim())}`
        : "";
      const res = await fetch(`/api/v1/admin/audit-logs${qs}`);
      const json = (await res.json()) as { success: boolean; data?: { items: AuditRow[] } };
      if (json.success && json.data) setLogs(json.data.items);
    } finally {
      setLoading(false);
    }
  }, [actionFilter]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const uniqueActors = useMemo(() => {
    const names = new Set(logs.map((l) => l.actorId?.email || l.actorId?.name || l.actorRole));
    return names.size;
  }, [logs]);

  const latestTime = logs[0]?.createdAt ? new Date(logs[0].createdAt).toLocaleString() : "—";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Immutable Audit Logs
          </h1>
          <p className="text-sm text-slate-500">
            Tamper-evident trail of admin actions, order approvals, and configuration changes
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="relative min-w-0 flex-1 sm:w-72 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value.toUpperCase())}
              placeholder="Filter by action (e.g. ORDER_APPROVED)"
              className="w-full bg-white pl-9"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadLogs()}
            disabled={loading}
            className="h-10 gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Pastel Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-[#EFF4FE] p-4">
          <p className="text-xs font-medium text-slate-600">Events in View</p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900">{logs.length}</p>
          <p className="mt-1 text-xs text-indigo-700">
            {actionFilter ? `Filtered: ${actionFilter}` : "Showing latest entries"}
          </p>
        </div>

        <div className="rounded-2xl bg-[#ECFDF5] p-4">
          <p className="text-xs font-medium text-slate-600">Unique Actors</p>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-700">{uniqueActors}</p>
          <p className="mt-1 text-xs text-slate-500">Admins &amp; automated system</p>
        </div>

        <div className="rounded-2xl bg-[#FDF3EA] p-4">
          <p className="text-xs font-medium text-slate-600">Latest Activity</p>
          <p className="mt-1.5 truncate text-sm font-extrabold text-slate-900">{latestTime}</p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-amber-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            Append-only log
          </p>
        </div>
      </div>

      {/* Quick Filter Chips */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
          <FileText className="h-3.5 w-3.5" />
          Quick filter:
        </span>
        {QUICK_FILTERS.map((chip) => {
          const active = actionFilter === chip.value;
          return (
            <button
              key={chip.label}
              type="button"
              onClick={() => setActionFilter(chip.value)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                active
                  ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Audit Table */}
      <Table className="min-w-[600px]">
        <TableHeader>
          <TableRow>
            <TableHead>Actor</TableHead>
            <TableHead>Action</TableHead>
            <TableHead>Target</TableHead>
            <TableHead>Timestamp</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading && logs.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4} className="py-10 text-center text-slate-500">
                <Loader2 className="mx-auto h-5 w-5 animate-spin text-indigo-600" />
              </TableCell>
            </TableRow>
          ) : logs.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4} className="py-10 text-center text-slate-500">
                No audit log entries match this filter.
              </TableCell>
            </TableRow>
          ) : (
            logs.map((l) => {
              const actorName = l.actorId?.name || "System";
              return (
                <TableRow key={l._id}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-700">
                        {actorName.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">{actorName}</p>
                        <p className="text-[11px] text-slate-500">{l.actorRole}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={getActionVariant(l.action)} className="font-mono text-xs">
                      {l.action}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-700">
                      {l.targetType}
                      {l.targetId ? ` #${l.targetId}` : ""}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-slate-500">
                    {new Date(l.createdAt).toLocaleString()}
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
}
