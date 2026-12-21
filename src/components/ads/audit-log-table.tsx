"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { auditLogsApi } from "@/lib/ads-system/api";
import { describeLoadError } from "@/lib/admin-load-error";
import { formatDateTime, humanize } from "@/lib/ads-system/format";
import type { AuditLogEntry, Pagination } from "@/lib/ads-system/types";
import { EmptyState, ErrorState, ListPagination, LoadingState } from "./ads-ui";

function summarizeChanges(changes: AuditLogEntry["changes"]): string {
  if (!changes || typeof changes !== "object") return "";
  const keys = Object.keys(changes);
  if (!keys.length) return "";
  return keys
    .slice(0, 6)
    .map((k) => {
      const v = (changes as Record<string, unknown>)[k];
      if (v && typeof v === "object" && "from" in (v as object) && "to" in (v as object)) {
        const c = v as { from: unknown; to: unknown };
        return `${humanize(k)}: ${String(c.from ?? "—")} → ${String(c.to ?? "—")}`;
      }
      if (v === null || typeof v !== "object") return `${humanize(k)}: ${String(v ?? "—")}`;
      return humanize(k);
    })
    .join("; ") + (keys.length > 6 ? ` (+${keys.length - 6} more)` : "");
}

export function AuditLogTable({ entityType, entityId }: { entityType: string; entityId: number }) {
  const [rows, setRows] = useState<AuditLogEntry[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ current_page: 1, per_page: 20, total: 0, total_pages: 1 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await auditLogsApi.list({ entity_type: entityType, entity_id: entityId, page });
      setRows(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setLoadError(describeLoadError(err, "audit log"));
    } finally {
      setLoading(false);
    }
  }, [entityType, entityId, page]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !rows.length) return <LoadingState label="Loading history…" />;
  if (loadError) return <ErrorState message={loadError} onRetry={load} />;
  if (!rows.length) return <EmptyState title="No history yet" />;

  return (
    <div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>When</TableHead>
            <TableHead>Who</TableHead>
            <TableHead>Action</TableHead>
            <TableHead>Details</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.id}>
              <TableCell className="whitespace-nowrap text-sm">{formatDateTime(r.created_at)}</TableCell>
              <TableCell className="text-sm">{r.user?.name ?? "System"}</TableCell>
              <TableCell className="text-sm">{humanize(r.action)}</TableCell>
              <TableCell className="text-xs text-muted-foreground">
                {r.reason && <p className="text-slate-700 dark:text-slate-300">Reason: {r.reason}</p>}
                {summarizeChanges(r.changes)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <ListPagination pagination={pagination} onPageChange={setPage} />
    </div>
  );
}
