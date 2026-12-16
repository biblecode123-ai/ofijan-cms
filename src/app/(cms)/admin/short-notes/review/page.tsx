"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { departmentApi, shortNoteWorkflowApi, type Department, type ShortNoteQueue, type ShortNoteStatus } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, ClipboardCheck } from "lucide-react";
import { NOTE_STATUS_LABELS, noteStatusClass } from "@/components/short-notes/ShortNoteWorkflowPanel";

type Tab = ShortNoteStatus | "proposed";

const TABS: Array<{ key: Tab; label: string }> = [
  { key: "in_review", label: "In review" },
  { key: "proposed", label: "Imported changes" },
  { key: "draft", label: "Drafts" },
  { key: "published", label: "Published" },
  { key: "archived", label: "Archived" },
];

/** Short notes by review state. Open a note to publish, send back or archive it. */
export default function ShortNoteReviewQueuePage() {
  const [tab, setTab] = useState<Tab>("in_review");
  const [departments, setDepartments] = useState<Department[]>([]);
  const [departmentId, setDepartmentId] = useState<number | "">("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ShortNoteQueue | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    departmentApi
      .getAll()
      .then((rows) => setDepartments(rows as Department[]))
      .catch(() => setDepartments([]));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(
        await shortNoteWorkflowApi.queue({
          status: tab,
          department_id: departmentId === "" ? undefined : departmentId,
          search: search.trim() || undefined,
          page,
        })
      );
    } catch (e: any) {
      setError(e?.message || "Could not load the review queue.");
    } finally {
      setLoading(false);
    }
  }, [tab, departmentId, search, page]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const count = (key: Tab) => (key === "proposed" ? data?.proposed_notes : data?.counts?.[key]) ?? 0;

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <ClipboardCheck className="h-6 w-6 text-indigo-500" /> Short Notes review
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Notes reach students only after an admin publishes them. Imported changes to published notes wait here until an admin applies them.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Button
            key={t.key}
            size="sm"
            variant={tab === t.key ? "default" : "outline"}
            onClick={() => {
              setTab(t.key);
              setPage(1);
            }}
          >
            {t.label}
            {data && <span className="ml-1 opacity-70">({count(t.key)})</span>}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <select
          className="border rounded px-2 py-1 text-sm"
          value={departmentId}
          onChange={(e) => {
            setDepartmentId(e.target.value ? Number(e.target.value) : "");
            setPage(1);
          }}
        >
          <option value="">All departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <Input
          className="max-w-xs"
          placeholder="Search titles"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <Link href="/admin/short-notes/import-export">
          <Button size="sm" variant="outline">
            Import or export notes
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{TABS.find((t) => t.key === tab)?.label}</CardTitle>
          <CardDescription>{data ? `${data.total} note${data.total === 1 ? "" : "s"}` : " "}</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </div>
          ) : error ? (
            <p className="text-sm text-red-600">{error}</p>
          ) : !data || data.items.length === 0 ? (
            <p className="text-sm text-slate-500">Nothing here.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 border-b">
                  <th className="py-2">Note</th>
                  <th>Department</th>
                  <th>Course</th>
                  <th>Status</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.id} className="border-b hover:bg-slate-50">
                    <td className="py-2">
                      <Link className="text-indigo-600 hover:underline" href={`/admin/short-notes/${row.id}`}>
                        {row.title}
                      </Link>
                      {row.proposed_revisions > 0 && (
                        <Badge variant="outline" className="ml-2 bg-amber-50 text-amber-800">
                          {row.proposed_revisions} change{row.proposed_revisions === 1 ? "" : "s"} waiting
                        </Badge>
                      )}
                      {row.review_note && <div className="text-xs text-slate-500 mt-0.5">Note: {row.review_note}</div>}
                    </td>
                    <td>{row.department?.name ?? "—"}</td>
                    <td>{row.course?.name ?? "—"}</td>
                    <td>
                      <Badge variant="outline" className={noteStatusClass(row.status)}>
                        {NOTE_STATUS_LABELS[(row.status ?? "published") as ShortNoteStatus] ?? row.status}
                      </Badge>
                    </td>
                    <td className="text-slate-500">{new Date(row.updated_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {data && data.last_page > 1 && (
            <div className="flex items-center gap-2 mt-4 text-sm">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              Page {data.current_page} of {data.last_page}
              <Button size="sm" variant="outline" disabled={page >= data.last_page} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
