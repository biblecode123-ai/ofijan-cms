"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  departmentApi,
  curriculumVersionApi,
  type CurriculumDiffLevel,
  type CurriculumDiffRecord,
  type CurriculumVersionComparison,
  type CurriculumVersionSummary,
  type Department,
} from "@/lib/api";
import { cn } from "@/lib/utils";
import { ArrowLeft, GitCompare, History, Loader2, Save } from "lucide-react";

const LEVELS: { key: CurriculumDiffLevel; label: string }[] = [
  { key: "course", label: "Courses" },
  { key: "chapter", label: "Chapters" },
  { key: "topic", label: "Topics" },
  { key: "subtopic", label: "Subtopics" },
];

const SOURCE_LABEL: Record<string, string> = {
  manual: "Saved by hand",
  before_import: "Before an import",
  import: "After an import",
};

function asArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  const inner = (value as any)?.data;
  return Array.isArray(inner) ? (inner as T[]) : [];
}

function formatDate(value: string | null): string {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString();
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "(empty)";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

const selectClass = cn(
  "h-10 w-full sm:max-w-md rounded-xl border border-stone-200 bg-white px-3 text-sm font-semibold text-census-ink",
  "focus:outline-none focus:ring-2 focus:ring-indigo-300 disabled:opacity-60"
);

export default function CurriculumVersionsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [departmentId, setDepartmentId] = useState("");
  const [versions, setVersions] = useState<CurriculumVersionSummary[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [label, setLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("current");
  const [comparing, setComparing] = useState(false);
  const [comparison, setComparison] = useState<CurriculumVersionComparison | null>(null);

  useEffect(() => {
    let cancelled = false;
    departmentApi
      .getAllSimple()
      .then((items: any) => {
        if (!cancelled) setDepartments(Array.isArray(items) ? items : asArray<Department>(items));
      })
      .catch(() => {
        if (!cancelled) toast.error("Could not load departments.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const sortedDepartments = useMemo(
    () => [...departments].sort((a, b) => String(a?.name || "").localeCompare(String(b?.name || ""))),
    [departments]
  );

  const loadVersions = async (deptId: string) => {
    setComparison(null);
    setFromId("");
    setToId("current");
    if (!deptId) {
      setVersions([]);
      return;
    }
    setLoadingVersions(true);
    try {
      const rows = asArray<CurriculumVersionSummary>(await curriculumVersionApi.list(Number(deptId)));
      setVersions(rows);
      if (rows[0]) setFromId(String(rows[0].id));
    } catch (error: any) {
      setVersions([]);
      toast.error(error?.message || "Could not load versions.");
    } finally {
      setLoadingVersions(false);
    }
  };

  const saveVersion = async () => {
    if (!departmentId || saving) return;
    setSaving(true);
    try {
      await curriculumVersionApi.save(Number(departmentId), { label: label.trim() || undefined });
      setLabel("");
      toast.success("Saved a copy of this department's curriculum.");
      await loadVersions(departmentId);
    } catch (error: any) {
      toast.error(error?.message || "Could not save a version.");
    } finally {
      setSaving(false);
    }
  };

  const compare = async () => {
    if (!fromId || comparing) return;
    setComparing(true);
    try {
      const result = await curriculumVersionApi.compare(Number(fromId), toId === "current" ? "current" : Number(toId));
      setComparison(result);
    } catch (error: any) {
      setComparison(null);
      toast.error(error?.message || "Could not compare these versions.");
    } finally {
      setComparing(false);
    }
  };

  const describe = (v: CurriculumVersionSummary) =>
    `Version ${v.version_number}${v.label ? ` · ${v.label}` : ""} · ${formatDate(v.created_at)}`;

  return (
    <div className="min-h-screen pb-20">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link
          href="/admin/curriculum"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#78716C] hover:text-census-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Curriculum
        </Link>

        <div className="mt-4 flex items-start gap-3">
          <div className="h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <History className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-census-ink">Curriculum versions</h1>
            <p className="text-sm text-[#78716C] mt-1">
              A copy is saved before and after every department import. You can also save one by hand and compare any
              two.
            </p>
          </div>
        </div>

        <Card className="mt-6 rounded-2xl border-stone-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-black">Department</CardTitle>
          </CardHeader>
          <CardContent>
            <select
              value={departmentId}
              onChange={(event) => {
                setDepartmentId(event.target.value);
                void loadVersions(event.target.value);
              }}
              className={selectClass}
            >
              <option value="">Choose a department</option>
              {sortedDepartments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>
          </CardContent>
        </Card>

        {departmentId && (
          <>
            <Card className="mt-5 rounded-2xl border-stone-200">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-black flex items-center gap-2">
                  <Save className="h-4 w-4 text-indigo-600" />
                  Save a version now
                </CardTitle>
                <CardDescription>Keeps a copy of the department&apos;s curriculum as it is right now.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col sm:flex-row sm:items-center gap-3">
                <input
                  value={label}
                  onChange={(event) => setLabel(event.target.value.slice(0, 80))}
                  placeholder="Label (optional), for example: Before 2027 review"
                  className={selectClass}
                />
                <Button
                  type="button"
                  onClick={saveVersion}
                  disabled={saving}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 font-bold"
                >
                  {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
                  Save version
                </Button>
              </CardContent>
            </Card>

            <Card className="mt-5 rounded-2xl border-stone-200">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-black">Saved versions</CardTitle>
              </CardHeader>
              <CardContent>
                {loadingVersions ? (
                  <p className="text-sm text-[#78716C] flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading versions...
                  </p>
                ) : versions.length === 0 ? (
                  <p className="text-sm text-[#78716C]">No versions saved for this department yet.</p>
                ) : (
                  <ul className="divide-y divide-stone-100">
                    {versions.map((v) => (
                      <li key={v.id} className="py-2 text-sm flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-census-ink">
                          Version {v.version_number}
                          {v.label ? <span className="font-semibold text-[#78716C]"> · {v.label}</span> : null}
                        </span>
                        <span className="text-xs text-[#78716C]">
                          {SOURCE_LABEL[v.source] || v.source} · {v.counts?.courses ?? 0} courses,{" "}
                          {v.counts?.topics ?? 0} topics · {formatDate(v.created_at)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            {versions.length > 0 && (
              <Card className="mt-5 rounded-2xl border-stone-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-black flex items-center gap-2">
                    <GitCompare className="h-4 w-4 text-indigo-600" />
                    Compare
                  </CardTitle>
                  <CardDescription>See what was added, removed or changed between two versions.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <select value={fromId} onChange={(e) => setFromId(e.target.value)} className={selectClass}>
                      {versions.map((v) => (
                        <option key={v.id} value={v.id}>
                          From: {describe(v)}
                        </option>
                      ))}
                    </select>
                    <select value={toId} onChange={(e) => setToId(e.target.value)} className={selectClass}>
                      <option value="current">To: the curriculum as it is now</option>
                      {versions
                        .filter((v) => String(v.id) !== fromId)
                        .map((v) => (
                          <option key={v.id} value={v.id}>
                            To: {describe(v)}
                          </option>
                        ))}
                    </select>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={compare}
                      disabled={!fromId || comparing}
                      className="rounded-xl font-bold"
                    >
                      {comparing ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
                      Compare
                    </Button>
                  </div>

                  {comparison && <ComparisonView comparison={comparison} />}
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function ComparisonView({ comparison }: { comparison: CurriculumVersionComparison }) {
  const { diff } = comparison;
  const total = diff.added.length + diff.removed.length + diff.changed.length;

  if (total === 0) {
    return <p className="text-sm font-semibold text-emerald-700">No differences.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {LEVELS.map(({ key, label }) => {
          const s = diff.summary[key];
          return (
            <div key={key} className="rounded-xl border border-stone-200 p-3 text-xs">
              <div className="font-black text-census-ink">{label}</div>
              <div className="text-emerald-700">+{s?.added ?? 0} added</div>
              <div className="text-rose-700">-{s?.removed ?? 0} removed</div>
              <div className="text-amber-700">{s?.changed ?? 0} changed</div>
            </div>
          );
        })}
      </div>
      <DiffList title="Added" tone="text-emerald-700" rows={diff.added} />
      <DiffList title="Removed" tone="text-rose-700" rows={diff.removed} />
      <DiffList title="Changed" tone="text-amber-700" rows={diff.changed} showFields />
    </div>
  );
}

function DiffList({
  title,
  tone,
  rows,
  showFields = false,
}: {
  title: string;
  tone: string;
  rows: CurriculumDiffRecord[];
  showFields?: boolean;
}) {
  if (rows.length === 0) return null;
  const shown = rows.slice(0, 200);
  return (
    <div>
      <h3 className={cn("text-sm font-black", tone)}>
        {title} ({rows.length})
      </h3>
      <ul className="mt-1 space-y-1 text-xs">
        {shown.map((row) => (
          <li key={`${row.level}:${row.id}`} className="rounded-lg bg-stone-50 px-2 py-1">
            <span className="font-bold capitalize">{row.level}</span> #{row.id}: {row.name || "(no name)"}
            {showFields && row.fields && (
              <ul className="ml-3 mt-0.5 text-[#78716C]">
                {Object.entries(row.fields).map(([field, change]) => (
                  <li key={field}>
                    {field}: {formatValue(change.from)} → {formatValue(change.to)}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      {rows.length > shown.length && (
        <p className="mt-1 text-xs text-[#78716C]">Showing the first {shown.length}.</p>
      )}
    </div>
  );
}
