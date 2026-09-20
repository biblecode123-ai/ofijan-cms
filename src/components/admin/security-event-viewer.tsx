"use client";

import React, { useEffect, useState } from "react";
import { examAttemptApi } from "@/lib/api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Shield,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Eye,
  Copy,
  MousePointerClick,
  Monitor,
  Globe,
  RefreshCw,
  Clock,
  User,
  FileText,
  Loader2,
  X,
} from "lucide-react";

interface SecurityEventViewerProps {
  attemptId: number | null;
  open: boolean;
  onClose: () => void;
}

interface EventMeta {
  attempt_id: number;
  student: { id: number; name: string; email: string } | null;
  exam: { id: number; title: string } | null;
  status: string;
  score: number | null;
  violation_score: number;
  total_events: number;
  violation_event_count: number;
  total_violation_weight: number;
  event_counts: Record<string, number>;
  severity_counts: Record<string, number>;
  started_at: string | null;
  ended_at: string | null;
  auto_submitted: boolean;
}

interface EventRow {
  id: number;
  event_type: string;
  severity: string;
  violation_weight: number;
  metadata: Record<string, any> | null;
  ip_address: string | null;
  user_agent: string | null;
  occurred_at: string;
}

const SEVERITY_CONFIG: Record<string, { color: string; bg: string; icon: React.ReactNode }> = {
  info: { color: "text-blue-700", bg: "bg-blue-100", icon: <Eye className="h-3 w-3" /> },
  low: { color: "text-slate-600", bg: "bg-slate-100", icon: <Globe className="h-3 w-3" /> },
  medium: { color: "text-amber-700", bg: "bg-amber-100", icon: <AlertTriangle className="h-3 w-3" /> },
  high: { color: "text-orange-700", bg: "bg-orange-100", icon: <ShieldAlert className="h-3 w-3" /> },
  critical: { color: "text-red-700", bg: "bg-red-100", icon: <ShieldAlert className="h-3 w-3" /> },
};

const EVENT_ICONS: Record<string, React.ReactNode> = {
  FULLSCREEN_EXITED: <Monitor className="h-4 w-4" />,
  FULLSCREEN_ENTERED: <Monitor className="h-4 w-4" />,
  TAB_SWITCH: <Eye className="h-4 w-4" />,
  WINDOW_BLUR: <Eye className="h-4 w-4" />,
  WINDOW_FOCUS: <Eye className="h-4 w-4" />,
  COPY_ATTEMPT: <Copy className="h-4 w-4" />,
  PASTE_ATTEMPT: <Copy className="h-4 w-4" />,
  CUT_ATTEMPT: <Copy className="h-4 w-4" />,
  RIGHT_CLICK_ATTEMPT: <MousePointerClick className="h-4 w-4" />,
  SCREENSHOT_ATTEMPT: <Eye className="h-4 w-4" />,
  PRINT_ATTEMPT: <RefreshCw className="h-4 w-4" />,
  MULTIPLE_TAB_DETECTED: <ShieldAlert className="h-4 w-4" />,
  PAGE_REFRESH: <RefreshCw className="h-4 w-4" />,
  NETWORK_DISCONNECTED: <Globe className="h-4 w-4" />,
  NETWORK_RECONNECTED: <Globe className="h-4 w-4" />,
  EXAM_STARTED: <ShieldCheck className="h-4 w-4" />,
  EXAM_RESUMED: <RefreshCw className="h-4 w-4" />,
  EXAM_SUBMITTED: <ShieldCheck className="h-4 w-4" />,
  TIME_EXPIRED: <Clock className="h-4 w-4" />,
  AUTO_SUBMITTED: <AlertTriangle className="h-4 w-4" />,
  VIOLATION_THRESHOLD_REACHED: <ShieldAlert className="h-4 w-4" />,
  ESCALATION_WARNED: <AlertTriangle className="h-4 w-4" />,
  ESCALATION_LOCKED: <ShieldAlert className="h-4 w-4" />,
  ESCALATION_REAUTHORIZED: <ShieldCheck className="h-4 w-4" />,
  DEVTOOLS_SUSPECTED: <ShieldAlert className="h-4 w-4" />,
  SESSION_DUPLICATION: <ShieldAlert className="h-4 w-4" />,
};

function formatEventType(type: string): string {
  return type
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatTime(iso: string | null): string {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function SecurityEventViewer({ attemptId, open, onClose }: SecurityEventViewerProps) {
  const [loading, setLoading] = useState(false);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [meta, setMeta] = useState<EventMeta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filterSeverity, setFilterSeverity] = useState<string>("all");

  useEffect(() => {
    if (!open || !attemptId) return;
    setLoading(true);
    setError(null);
    setEvents([]);
    setMeta(null);

    examAttemptApi
      .getEvents(attemptId)
      .then((res: any) => {
        setEvents(res?.data ?? []);
        setMeta(res?.meta ?? null);
      })
      .catch((err: any) => {
        setError(err?.message || "Failed to load security events.");
      })
      .finally(() => setLoading(false));
  }, [open, attemptId]);

  const filteredEvents =
    filterSeverity === "all"
      ? events
      : events.filter((e) => e.severity === filterSeverity);

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Shield className="h-5 w-5 text-red-600" />
            Security Events
            {meta?.exam && (
              <span className="text-sm font-normal text-slate-500">
                — {meta.exam.title}
              </span>
            )}
          </DialogTitle>
          <DialogDescription>
            Integrity signals and violation timeline for this attempt.
            Events are recorded server-side and are not proof of cheating.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : error ? (
          <div className="text-center py-8 text-red-600">{error}</div>
        ) : (
          <div className="space-y-6">
            {/* ── Summary Cards ────────────────────────────────────── */}
            {meta && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Card className="rounded-xl border-0 shadow-sm bg-white p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    <span className="text-xs font-medium text-slate-500">Student</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {meta.student?.name || `#${meta.student?.id}`}
                  </p>
                </Card>
                <Card className="rounded-xl border-0 shadow-sm bg-white p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <FileText className="h-3.5 w-3.5 text-slate-400" />
                    <span className="text-xs font-medium text-slate-500">Status</span>
                  </div>
                  <Badge
                    className={
                      meta.status === "active"
                        ? "bg-blue-100 text-blue-700"
                        : meta.status === "submitted" || meta.status === "completed"
                        ? "bg-green-100 text-green-700"
                        : meta.status === "locked"
                        ? "bg-red-100 text-red-700"
                        : "bg-slate-100 text-slate-600"
                    }
                  >
                    {meta.status}
                  </Badge>
                  {meta.auto_submitted && (
                    <span className="text-xs text-amber-600 ml-1">(auto)</span>
                  )}
                </Card>
                <Card className="rounded-xl border-0 shadow-sm bg-white p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                    <span className="text-xs font-medium text-slate-500">Violation Score</span>
                  </div>
                  <p
                    className={`text-sm font-bold ${
                      meta.violation_score > 0 ? "text-red-600" : "text-green-600"
                    }`}
                  >
                    {meta.violation_score}
                  </p>
                </Card>
                <Card className="rounded-xl border-0 shadow-sm bg-white p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    <span className="text-xs font-medium text-slate-500">Duration</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">
                    {meta.started_at && meta.ended_at
                      ? `${Math.round(
                          (new Date(meta.ended_at).getTime() -
                            new Date(meta.started_at).getTime()) /
                            60000
                        )} min`
                      : meta.started_at
                      ? `${Math.round(
                          (Date.now() - new Date(meta.started_at).getTime()) / 60000
                        )} min (ongoing)`
                      : "-"}
                  </p>
                </Card>
              </div>
            )}

            {/* ── Severity Breakdown ───────────────────────────────── */}
            {meta && Object.keys(meta.severity_counts).length > 0 && (
              <Card className="rounded-xl border-0 shadow-sm bg-white p-4">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                  Events by Severity
                </h4>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(meta.severity_counts)
                    .sort(([, a], [, b]) => b - a)
                    .map(([severity, count]) => {
                      const cfg = SEVERITY_CONFIG[severity] ?? SEVERITY_CONFIG.info;
                      return (
                        <button
                          key={severity}
                          onClick={() =>
                            setFilterSeverity(
                              filterSeverity === severity ? "all" : severity
                            )
                          }
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                            filterSeverity === severity
                              ? "ring-2 ring-primary ring-offset-1"
                              : ""
                          } ${cfg.bg} ${cfg.color}`}
                        >
                          {cfg.icon}
                          <span className="capitalize">{severity}</span>
                          <span className="font-bold">{count}</span>
                        </button>
                      );
                    })}
                  {filterSeverity !== "all" && (
                    <button
                      onClick={() => setFilterSeverity("all")}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 text-slate-600 hover:bg-slate-200"
                    >
                      <X className="h-3 w-3" /> Clear filter
                    </button>
                  )}
                </div>
              </Card>
            )}

            {/* ── Event Type Breakdown ─────────────────────────────── */}
            {meta && Object.keys(meta.event_counts).length > 0 && (
              <Card className="rounded-xl border-0 shadow-sm bg-white p-4">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                  Events by Type
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {Object.entries(meta.event_counts)
                    .sort(([, a], [, b]) => b - a)
                    .map(([type, count]) => (
                      <div
                        key={type}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-100"
                      >
                        <span className="text-slate-400">
                          {EVENT_ICONS[type] ?? <Eye className="h-4 w-4" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-slate-700 truncate">
                            {formatEventType(type)}
                          </p>
                          <p className="text-xs text-slate-400">{count}x</p>
                        </div>
                      </div>
                    ))}
                </div>
              </Card>
            )}

            {/* ── Full Event Timeline ──────────────────────────────── */}
            <Card className="rounded-xl border-0 shadow-sm bg-white p-4">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                Event Timeline ({filteredEvents.length} events)
              </h4>
              {filteredEvents.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">
                  No events recorded for this attempt.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-96 overflow-y-auto">
                  {filteredEvents.map((event) => {
                    const cfg = SEVERITY_CONFIG[event.severity] ?? SEVERITY_CONFIG.info;
                    return (
                      <div
                        key={event.id}
                        className="flex items-start gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-50 transition-colors"
                      >
                        <div className="mt-0.5 text-slate-400">
                          {EVENT_ICONS[event.event_type] ?? <Eye className="h-4 w-4" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium text-slate-800">
                              {formatEventType(event.event_type)}
                            </span>
                            <Badge className={`${cfg.bg} ${cfg.color} text-[10px]`}>
                              {event.severity}
                            </Badge>
                            {event.violation_weight > 0 && (
                              <span className="text-[10px] font-bold text-red-500">
                                +{event.violation_weight} pts
                              </span>
                            )}
                          </div>
                          {event.metadata && Object.keys(event.metadata).length > 0 && (
                            <p className="text-xs text-slate-400 mt-0.5">
                              {JSON.stringify(event.metadata)}
                            </p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xs text-slate-400">
                            {timeAgo(event.occurred_at)}
                          </p>
                          <p className="text-[10px] text-slate-300">
                            {formatTime(event.occurred_at)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            {/* ── Time Range ───────────────────────────────────────── */}
            {meta?.started_at && (
              <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                <span>Started: {formatTime(meta.started_at)}</span>
                <span>Ended: {formatTime(meta.ended_at)}</span>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
