"use client";

import React, { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface AuditRow {
  _id: string;
  actorId?: { name?: string; email?: string; role?: string };
  actorRole: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  createdAt: string;
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [actionFilter, setActionFilter] = useState("");

  useEffect(() => {
    const qs = actionFilter.trim() ? `?action=${encodeURIComponent(actionFilter.trim())}` : "";
    void fetch(`/api/v1/admin/audit-logs${qs}`)
      .then((r) => r.json())
      .then((j: { success: boolean; data?: { items: AuditRow[] } }) => {
        if (j.success && j.data) setLogs(j.data.items);
      });
  }, [actionFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Immutable Audit Logs</h1>
        <Input
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value.toUpperCase())}
          placeholder="Filter by action (e.g. ORDER_APPROVED)"
          className="w-72 bg-white"
        />
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Actor</TableHead>
            <TableHead>Action</TableHead>
            <TableHead>Target</TableHead>
            <TableHead>Timestamp</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {logs.map((l) => (
            <TableRow key={l._id}>
              <TableCell>
                <p className="font-medium">{l.actorId?.name || "System"}</p>
                <p className="text-xs text-slate-500">{l.actorRole}</p>
              </TableCell>
              <TableCell>
                <Badge variant="outline" className="font-mono text-xs">
                  {l.action}
                </Badge>
              </TableCell>
              <TableCell className="font-mono text-xs">
                {l.targetType} {l.targetId ? `#${l.targetId}` : ""}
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
