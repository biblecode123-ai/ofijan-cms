"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { blueprintApi, type BlueprintValidation } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  RefreshCw,
} from "lucide-react";

const CATEGORY_LABELS: Record<string, string> = {
  reference: "Curriculum reference",
  hierarchy: "Hierarchy",
  duplicate: "Duplicate mapping",
  weights: "Weight distribution",
  structure: "Structure",
  content: "Content requirement",
};

function SeverityBadge({ severity }: { severity: string }) {
  if (severity === "error")
    return (
      <Badge className="bg-red-100 text-red-700 border-red-200">
        <XCircle className="h-3 w-3 mr-1" /> Error
      </Badge>
    );
  return (
    <Badge className="bg-amber-100 text-amber-700 border-amber-200">
      <AlertTriangle className="h-3 w-3 mr-1" /> Warning
    </Badge>
  );
}

export default function BlueprintValidationPage() {
  const params = useParams();
  const router = useRouter();
  const blueprintId = parseInt(params.id as string);

  const [report, setReport] = useState<BlueprintValidation | null>(null);
  const [blueprintName, setBlueprintName] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [res, bpRes] = await Promise.all([
        blueprintApi.validate(blueprintId),
        blueprintApi.getById(blueprintId).catch(() => null),
      ]);
      setReport(res as unknown as BlueprintValidation);
      if (bpRes && typeof bpRes === "object" && "name" in bpRes) {
        setBlueprintName((bpRes as { name?: string }).name ?? "");
      }
    } catch (err) {
      setError("Failed to run validation.");
    } finally {
      setLoading(false);
    }
  }, [blueprintId]);

  useEffect(() => {
    if (blueprintId) void load();
  }, [blueprintId, load]);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Link href="/admin/blueprints" className="hover:text-primary">Blueprints</Link>
            <span>/</span>
            <Link href={`/admin/blueprints/${blueprintId}`} className="hover:text-primary">
              {blueprintName || `#${blueprintId}`}
            </Link>
            <span>/</span>
            <span className="font-medium text-slate-700">Validation</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1 flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-primary" />
            Pre-Publish Validation
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Checks curriculum references, hierarchy integrity, duplicate mappings,
            weight distribution, and structural completeness against the registered
            Department → Course → Chapter → Topic → Subtopic tree.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Re-run
          </Button>
          <Button variant="ghost" onClick={() => router.push(`/admin/blueprints/${blueprintId}`)}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Builder
          </Button>
        </div>
      </div>

      {loading && !report ? (
        <div className="flex items-center justify-center py-24 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin mr-2" /> Running validation…
        </div>
      ) : error && !report ? (
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-red-700">
          <p className="font-semibold">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      ) : report ? (
        <>
          {/* Verdict card */}
          <div
            className={`rounded-xl border p-6 ${
              report.can_publish
                ? "bg-emerald-50 border-emerald-200"
                : "bg-red-50 border-red-200"
            }`}
          >
            <div className="flex items-center gap-3">
              {report.can_publish ? (
                <CheckCircle2 className="h-8 w-8 text-emerald-600" />
              ) : (
                <ShieldAlert className="h-8 w-8 text-red-600" />
              )}
              <div>
                <p className={`text-lg font-bold ${report.can_publish ? "text-emerald-800" : "text-red-800"}`}>
                  {report.can_publish
                    ? "Ready to publish — no blocking problems found"
                    : "Cannot publish — fix the errors below first"}
                </p>
                <p className="text-sm text-slate-600">
                  {report.summary.errors} error{report.summary.errors !== 1 ? "s" : ""} ·{" "}
                  {report.summary.warnings} warning{report.summary.warnings !== 1 ? "s" : ""} ·{" "}
                  {report.summary.areas} area{report.summary.areas !== 1 ? "s" : ""} ·{" "}
                  {report.summary.items} item{report.summary.items !== 1 ? "s" : ""} ·{" "}
                  weights {report.summary.weight_total}%
                </p>
              </div>
            </div>
          </div>

          {/* Issue list */}
          {report.issues.length === 0 ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-8 text-center">
              <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto mb-3" />
              <p className="font-semibold text-emerald-800">All checks passed</p>
              <p className="text-sm text-emerald-700 mt-1">
                Every reference, hierarchy link, mapping, and weight is valid.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {report.issues.map((issue, i) => (
                <li
                  key={`${issue.category}-${i}`}
                  className={`rounded-xl border p-4 ${
                    issue.severity === "error"
                      ? "bg-white border-red-200"
                      : "bg-white border-amber-200"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <SeverityBadge severity={issue.severity} />
                    <Badge variant="outline" className="shrink-0">
                      {CATEGORY_LABELS[issue.category] ?? issue.category}
                    </Badge>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-slate-800">{issue.message}</p>
                      {issue.area_name && (
                        <p className="text-xs text-slate-400 mt-0.5">
                          Area: {issue.area_name}
                          {issue.area_id ? ` (#${issue.area_id})` : ""}
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
    </div>
  );
}
