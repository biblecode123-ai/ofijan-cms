"use client";

import React, { useState, useEffect, useCallback } from "react";
import { AdminDataTable, type Column, type PaginationInfo } from "@/components/admin/admin-data-table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { ShieldAlert, Save, Download, ShieldCheck } from "lucide-react";
import { fetchApi } from "@/lib/api";

/* ─── types ──────────────────────────────────────────────────────────────── */

interface StudentRow {
  id: number;
  user_id: number;
  name: string;
  email: string;
  violations: number;
  distinct_notes: number;
  locks: number;
  failed_reauths: number;
  last_violation_at: string | null;
}

interface EventRow {
  id: number;
  user_id: number;
  user: { id: number; name: string; email: string } | null;
  note_id: number | null;
  note_title: string | null;
  event_type: string;
  description: string | null;
  ip_address: string | null;
  created_at: string | null;
}

interface ProtectionSettings {
  [key: string]: string | number | boolean;
}

/* Editable allowlist — must mirror the backend EDITABLE map. */
const BOOLEAN_SETTINGS: Array<{ key: string; label: string; description: string }> = [
  { key: "short_note_protected_viewer_enabled", label: "Protected viewer", description: "Serve notes through the protected viewer instead of raw files." },
  { key: "short_note_watermark_enabled", label: "Watermark", description: "Overlay the student's identity on the note." },
  { key: "short_note_blur_on_focus_loss", label: "Blur on focus loss", description: "Blur the note when the tab/window loses focus." },
  { key: "short_note_copy_protection_enabled", label: "Copy protection", description: "Block copy/cut/context-menu on note content." },
  { key: "short_note_print_disabled", label: "Disable printing", description: "Block print dialogs while viewing a note." },
  { key: "short_note_download_disabled", label: "Disable downloads", description: "Hide download paths for note files." },
];

const NUMERIC_SETTINGS: Array<{ key: string; label: string; description: string; min: number; max: number }> = [
  { key: "short_note_rate_limit_per_minute", label: "Rate limit / minute", description: "Max viewer requests per minute per student.", min: 1, max: 600 },
  { key: "short_note_escalation_warn_at", label: "Escalation warn at", description: "Violations before the student is warned.", min: 1, max: 100 },
  { key: "short_note_escalation_lock_at", label: "Escalation lock at", description: "Violations before the note locks (re-auth required).", min: 2, max: 100 },
];

const WATERMARK_KEY = "short_note_watermark_text";

const EVENT_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "all", label: "All events" },
  { value: "short_note_protection_event_copy_attempt", label: "Copy attempt" },
  { value: "short_note_protection_event_save_attempt", label: "Save attempt" },
  { value: "short_note_protection_event_print_attempt", label: "Print attempt" },
  { value: "short_note_protection_event_screenshot_attempt", label: "Screenshot attempt" },
  { value: "short_note_protection_event_focus_loss", label: "Focus loss" },
  { value: "short_note_protection_event_escape_blur_attempt", label: "Escape-from-blur" },
  { value: "short_note_protection_event_escalation_locked", label: "Note locked" },
  { value: "short_note_reauth_failed", label: "Failed re-auth" },
  { value: "short_note_reauthorized", label: "Re-authenticated" },
  { value: "short_note_access_denied", label: "Access denied" },
  { value: "short_note_view", label: "View" },
  { value: "short_note_download", label: "Download" },
];

function eventLabel(type: string): string {
  return EVENT_OPTIONS.find((o) => o.value === type)?.label ?? type;
}

const PAGE_SIZE = 25;

/* ─── component ──────────────────────────────────────────────────────────── */

export default function ShortNoteProtectionPage() {
  const [tab, setTab] = useState("thresholds");

  /* settings */
  const [settings, setSettings] = useState<ProtectionSettings>({});
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  /* students */
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [studentPage, setStudentPage] = useState(1);
  const [studentTotal, setStudentTotal] = useState(0);
  const [studentPages, setStudentPages] = useState(1);

  /* events */
  const [events, setEvents] = useState<EventRow[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventSearch, setEventSearch] = useState("");
  const [eventPage, setEventPage] = useState(1);
  const [eventTotal, setEventTotal] = useState(0);
  const [eventPages, setEventPages] = useState(1);
  const [eventType, setEventType] = useState("all");

  const loadSettings = useCallback(async () => {
    setSettingsLoading(true);
    try {
      const res = await fetchApi<{ settings: ProtectionSettings }>("/admin/short-note-protection/settings");
      setSettings(res?.settings ?? {});
    } catch (e: any) {
      toast.error(e?.message || "Failed to load protection settings");
    } finally {
      setSettingsLoading(false);
    }
  }, []);

  const loadStudents = useCallback(async () => {
    setStudentsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(studentPage),
        per_page: String(PAGE_SIZE),
      });
      if (studentSearch.trim()) params.set("search", studentSearch.trim());
      const res = await fetchApi<{ data: StudentRow[]; last_page: number; total: number }>(
        `/admin/short-note-protection/students?${params.toString()}`
      );
      setStudents((res?.data ?? []).map((r) => ({ ...r, id: r.user_id })));
      setStudentPages(res?.last_page ?? 1);
      setStudentTotal(res?.total ?? 0);
    } catch (e: any) {
      toast.error(e?.message || "Failed to load violation history");
    } finally {
      setStudentsLoading(false);
    }
  }, [studentPage, studentSearch]);

  const loadEvents = useCallback(async () => {
    setEventsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(eventPage),
        per_page: String(PAGE_SIZE),
      });
      if (eventSearch.trim()) params.set("search", eventSearch.trim());
      if (eventType !== "all") params.set("activity_type", eventType);
      const res = await fetchApi<{ data: EventRow[]; last_page: number; total: number }>(
        `/admin/short-note-protection/events?${params.toString()}`
      );
      setEvents(res?.data ?? []);
      setEventPages(res?.last_page ?? 1);
      setEventTotal(res?.total ?? 0);
    } catch (e: any) {
      toast.error(e?.message || "Failed to load event trail");
    } finally {
      setEventsLoading(false);
    }
  }, [eventPage, eventSearch, eventType]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    if (tab === "violations") loadStudents();
  }, [tab, loadStudents]);

  useEffect(() => {
    if (tab === "events") loadEvents();
  }, [tab, loadEvents]);

  const saveSettings = async () => {
    setSaving(true);
    try {
      const payload: ProtectionSettings = {};
      for (const def of BOOLEAN_SETTINGS) payload[def.key] = Boolean(settings[def.key]);
      for (const def of NUMERIC_SETTINGS) payload[def.key] = Number(settings[def.key] ?? def.min);
      payload[WATERMARK_KEY] = String(settings[WATERMARK_KEY] ?? "OFIJAN PROTECTED CONTENT");

      const res = await fetchApi<ProtectionSettings>("/admin/short-note-protection/settings", {
        method: "PUT",
        body: JSON.stringify({ settings: payload }),
      });
      if (res) setSettings(res);
      toast.success("Protection settings saved");
    } catch (e: any) {
      toast.error(e?.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const header = "student_id,name,email,violations,distinct_notes,locks,failed_reauths,last_violation_at";
    const lines = students.map((r) =>
      [r.user_id, r.name, r.email, r.violations, r.distinct_notes, r.locks, r.failed_reauths, r.last_violation_at ?? ""]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `short-note-violations-page-${studentPage}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ─── table columns ──────────────────────────────────────────────── */

  const studentColumns: Column<StudentRow>[] = [
    {
      key: "student",
      header: "Student",
      render: (r) => (
        <div>
          <div className="text-sm font-medium text-slate-900">{r.name}</div>
          <div className="text-xs text-slate-500">{r.email}</div>
        </div>
      ),
    },
    {
      key: "violations",
      header: "Violations",
      render: (r) => (
        <Badge variant={r.violations >= 10 ? "destructive" : r.violations >= 5 ? "secondary" : "outline"}>
          {r.violations}
        </Badge>
      ),
    },
    { key: "distinct_notes", header: "Notes", render: (r) => <span className="text-sm">{r.distinct_notes}</span> },
    { key: "locks", header: "Locks", render: (r) => <span className="text-sm">{r.locks}</span> },
    { key: "failed_reauths", header: "Failed re-auth", render: (r) => <span className="text-sm">{r.failed_reauths}</span> },
    {
      key: "last_violation_at",
      header: "Last violation",
      render: (r) => <span className="text-xs text-slate-500">{r.last_violation_at ? new Date(r.last_violation_at).toLocaleString() : "-"}</span>,
    },
  ];

  const eventColumns: Column<EventRow>[] = [
    {
      key: "student",
      header: "Student",
      render: (r) => (
        <div>
          <div className="text-sm font-medium text-slate-900">{r.user?.name ?? `#${r.user_id}`}</div>
          <div className="text-xs text-slate-500">{r.user?.email ?? "-"}</div>
        </div>
      ),
    },
    { key: "event_type", header: "Event", render: (r) => <Badge variant="outline">{eventLabel(r.event_type)}</Badge> },
    { key: "note_title", header: "Note", render: (r) => <span className="text-sm text-slate-700">{r.note_title ?? (r.note_id ? `#${r.note_id}` : "-")}</span> },
    { key: "ip_address", header: "IP", render: (r) => <span className="text-xs text-slate-500">{r.ip_address ?? "-"}</span> },
    {
      key: "created_at",
      header: "When",
      render: (r) => <span className="text-xs text-slate-500">{r.created_at ? new Date(r.created_at).toLocaleString() : "-"}</span>,
    },
  ];

  /* ─── render ─────────────────────────────────────────────────────── */

  return (
    <div className="space-y-6">
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="thresholds">Protection &amp; Thresholds</TabsTrigger>
          <TabsTrigger value="violations">Student Violations</TabsTrigger>
          <TabsTrigger value="events">Event Trail</TabsTrigger>
        </TabsList>

        {/* ── thresholds ── */}
        <TabsContent value="thresholds" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5" /> Viewer protections
              </CardTitle>
              <CardDescription>
                Applied live from the system_settings table — no deploy needed. Changes are audited.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {settingsLoading ? (
                <p className="text-sm text-slate-500">Loading settings…</p>
              ) : (
                <>
                  <div className="grid gap-4 md:grid-cols-2">
                    {BOOLEAN_SETTINGS.map((def) => (
                      <div key={def.key} className="flex items-start justify-between gap-4 rounded-lg border p-3">
                        <div>
                          <Label htmlFor={def.key} className="text-sm font-medium">{def.label}</Label>
                          <p className="text-xs text-slate-500">{def.description}</p>
                        </div>
                        <Switch
                          id={def.key}
                          checked={Boolean(settings[def.key])}
                          onCheckedChange={(v) => setSettings((prev) => ({ ...prev, [def.key]: v }))}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-4 md:grid-cols-3">
                    {NUMERIC_SETTINGS.map((def) => (
                      <div key={def.key} className="rounded-lg border p-3">
                        <Label htmlFor={def.key} className="text-sm font-medium">{def.label}</Label>
                        <p className="mb-2 text-xs text-slate-500">{def.description}</p>
                        <Input
                          id={def.key}
                          type="number"
                          min={def.min}
                          max={def.max}
                          value={String(settings[def.key] ?? def.min)}
                          onChange={(e) => setSettings((prev) => ({ ...prev, [def.key]: e.target.value }))}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="rounded-lg border p-3">
                    <Label htmlFor={WATERMARK_KEY} className="text-sm font-medium">Watermark text</Label>
                    <p className="mb-2 text-xs text-slate-500">Overlay text drawn on protected notes.</p>
                    <Input
                      id={WATERMARK_KEY}
                      value={String(settings[WATERMARK_KEY] ?? "OFIJAN PROTECTED CONTENT")}
                      onChange={(e) => setSettings((prev) => ({ ...prev, [WATERMARK_KEY]: e.target.value }))}
                    />
                  </div>

                  <Button onClick={saveSettings} disabled={saving}>
                    <Save className="mr-2 h-4 w-4" /> {saving ? "Saving…" : "Save settings"}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── violations ── */}
        <TabsContent value="violations" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              className="max-w-xs"
              placeholder="Search student name or email…"
              value={studentSearch}
              onChange={(e) => {
                setStudentSearch(e.target.value);
                setStudentPage(1);
              }}
            />
            <Button variant="outline" onClick={exportCsv} disabled={students.length === 0}>
              <Download className="mr-2 h-4 w-4" /> Export CSV
            </Button>
            <span className="ml-auto text-sm text-slate-500">{studentTotal} students with violations</span>
          </div>

          <AdminDataTable<StudentRow>
            title="Per-student violation history"
            description="Aggregated protection violations. Ordered by risk — most violations first."
            columns={studentColumns}
            data={students}
            loading={studentsLoading}
            error={null}
            pagination={{ page: studentPage, limit: PAGE_SIZE, total: studentTotal, totalPages: studentPages }}
            onPageChange={setStudentPage}
            onRetry={loadStudents}
            emptyMessage="No violations recorded yet."
          />
        </TabsContent>

        {/* ── events ── */}
        <TabsContent value="events" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              className="max-w-xs"
              placeholder="Search student name or email…"
              value={eventSearch}
              onChange={(e) => {
                setEventSearch(e.target.value);
                setEventPage(1);
              }}
            />
            <Select value={eventType} onValueChange={(v) => { setEventType(v); setEventPage(1); }}>
              <SelectTrigger className="w-56">
                <SelectValue placeholder="All events" />
              </SelectTrigger>
              <SelectContent>
                {EVENT_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="ml-auto text-sm text-slate-500">{eventTotal} events</span>
          </div>

          <AdminDataTable<EventRow>
            title="Protection event trail"
            description="Every copy attempt, lock, re-auth, and access event on protected short notes."
            columns={eventColumns}
            data={events}
            loading={eventsLoading}
            error={null}
            pagination={{ page: eventPage, limit: PAGE_SIZE, total: eventTotal, totalPages: eventPages }}
            onPageChange={setEventPage}
            onRetry={loadEvents}
            emptyMessage="No events recorded yet."
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
