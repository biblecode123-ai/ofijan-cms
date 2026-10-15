"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { adminApi, studyAdminApi, universityApi, departmentApi } from "@/lib/api";
import { fmtDuration } from "@/lib/study-time";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Loader2,
  Search,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
} from "lucide-react";

/* ============================ types ============================ */

interface EngagementPeriod {
  type: string;
  start: string;
  end: string;
}

interface EngagementSummary {
  registered_students: number;
  active_students: number;
  inactive_students: number;
  new_students: number;
  total_activities: number;
  logged_in_students: number;
  active_departments: number;
  active_universities: number;
}

interface EngagementOverview {
  period: EngagementPeriod;
  summary: EngagementSummary;
  comparison: {
    previous_period_active_students: number;
    change_percentage: number;
  };
}

interface TrendBucket {
  date: string;
  active_students: number;
  activities: number;
}

interface FeatureRow {
  feature: string;
  unique_students: number;
  activities: number;
  percentage: number;
}

interface GroupRow {
  id: number | null;
  rank: number | null;
  name: string;
  registered_students: number;
  active_students: number;
  inactive_students: number;
  activity_rate: number;
  total_activities: number;
  previous_period_active_students: number;
  change_percentage: number;
}

interface GroupTable {
  data: GroupRow[];
  current_page: number;
  last_page: number;
  total: number;
}

/* ============================ constants ============================ */

const PERIODS = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "this_week", label: "This Week" },
  { value: "last_week", label: "Last Week" },
  { value: "this_month", label: "This Month" },
  { value: "last_month", label: "Last Month" },
  { value: "this_year", label: "This Year" },
  { value: "last_year", label: "Last Year" },
  { value: "custom", label: "Custom" },
];

const FEATURE_LABELS: Record<string, string> = {
  exams: "Exams",
  short_notes: "Short Notes",
  study_plans: "Study Plans",
  study_sessions: "Study Sessions",
  quizzes: "Quizzes",
};

/* ============================ page ============================ */

export default function StudentEngagementPage() {
  // ---- filters (single source of truth; every fetch derives from these) ----
  const [period, setPeriod] = useState("this_week");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [universityId, setUniversityId] = useState<string>("all");
  const [departmentId, setDepartmentId] = useState<string>("all");

  // ---- data ----
  const [breakdown, setBreakdown] = useState<{ overview: EngagementOverview; trend: { granularity: string; buckets: TrendBucket[] }; features: FeatureRow[] } | null>(null);
  const [deptTable, setDeptTable] = useState<GroupTable | null>(null);
  const [uniTable, setUniTable] = useState<GroupTable | null>(null);
  const [universities, setUniversities] = useState<{ id: number; name: string }[]>([]);
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);

  // ---- table controls ----
  const [deptPage, setDeptPage] = useState(1);
  const [uniPage, setUniPage] = useState(1);
  const [deptSearchInput, setDeptSearchInput] = useState("");
  const [deptSearch, setDeptSearch] = useState("");
  const [uniSearchInput, setUniSearchInput] = useState("");
  const [uniSearch, setUniSearch] = useState("");
  const [deptSort, setDeptSort] = useState("active_students");
  const [uniSort, setUniSort] = useState("active_students");

  // ---- tabs ----
  const [activeTab, setActiveTab] = useState<"overview" | "study">("overview");

  // ---- ui state ----
  const [loading, setLoading] = useState(true);
  const [tablesLoading, setTablesLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const filterParams = useMemo(() => {
    const params: Record<string, string> = { period };
    if (period === "custom") {
      if (customStart) params.start_date = customStart;
      if (customEnd) params.end_date = customEnd;
    }
    if (universityId !== "all") params.university_id = universityId;
    if (departmentId !== "all") params.department_id = departmentId;
    return params;
  }, [period, customStart, customEnd, universityId, departmentId]);

  /* One aggregate request for all charts + summary (duplicate-request
     prevention: a filter change triggers exactly one breakdown call). */
  const loadBreakdown = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getEngagementBreakdown(filterParams as any);
      const payload = (res as any)?.data ?? res;
      setBreakdown(payload);
    } catch (err: any) {
      setError(err?.message || "Failed to load engagement analytics.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, customStart, customEnd, universityId, departmentId]);

  /* Tables load with their own paging/search state. */
  const loadTables = useCallback(async () => {
    setTablesLoading(true);
    try {
      const [d, u] = await Promise.all([
        adminApi.getEngagementDepartments({
          ...filterParams,
          search: deptSearch,
          sort: deptSort,
          page: deptPage,
          per_page: 10,
        } as any),
        adminApi.getEngagementUniversities({
          ...filterParams,
          search: uniSearch,
          sort: uniSort,
          page: uniPage,
          per_page: 10,
        } as any),
      ]);
      setDeptTable(asGroupTable(d));
      setUniTable(asGroupTable(u));
    } catch {
      // Tables degrade to empty; the summary still renders.
    } finally {
      setTablesLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterParams, deptSearch, deptSort, deptPage, uniSearch, uniSort, uniPage]);

  /* Dimension pickers populate once. */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Reuse the existing dimension APIs (fetchAllPages caches + dedupes).
        const [u, d] = await Promise.all([
          universityApi.getAll().catch(() => null),
          departmentApi.getAllSimple().catch(() => null),
        ]);
        if (cancelled) return;
        const uList = ((u as any)?.data?.data ?? (u as any)?.data ?? []) as any[];
        const dList = ((d as any)?.data?.data ?? (d as any)?.data ?? []) as any[];
        setUniversities(uList.map((x) => ({ id: x.id, name: x.name_en || x.name || `University #${x.id}` })).slice(0, 100));
        setDepartments(dList.map((x) => ({ id: x.id, name: x.name || `Department #${x.id}` })).slice(0, 100));
      } catch {
        /* pickers stay empty — not critical */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /* Initial load + refetch when filters change (both effects depend on the
     same filterParams memo, so one filter change = one fetch each, debounced
     by React batching). */
  useEffect(() => {
    loadBreakdown();
  }, [loadBreakdown]);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  /* Debounce the search inputs into the committed search state. */
  useEffect(() => {
    const t = setTimeout(() => setDeptSearch(deptSearchInput), 400);
    return () => clearTimeout(t);
  }, [deptSearchInput]);
  useEffect(() => {
    const t = setTimeout(() => setUniSearch(uniSearchInput), 400);
    return () => clearTimeout(t);
  }, [uniSearchInput]);

  const ov = breakdown?.overview;
  const summary = ov?.summary;
  const comparison = ov?.comparison;
  const buckets = breakdown?.trend?.buckets ?? [];
  const features = breakdown?.features ?? [];

  const changePct = comparison?.change_percentage ?? 0;
  const rate = computeRate(summary);
  const loggedNotActive = summary ? Math.max(0, summary.logged_in_students - summary.active_students) : 0;

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#1C1917]">
      <div className="mx-auto max-w-7xl px-4 py-8 md:px-10 md:py-10 space-y-8">

        {/* ============ Masthead ============ */}
        <header className="border-b-2 border-[#1C1917] pb-6">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-[#78716C]">
                Ofijan · Roll call
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">
                Student Engagement
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#57534E]">
                A student is counted once for the whole period if they took an exam,
                opened a short note, followed a study plan or finished a quiz. Signing
                in alone is not counted.
              </p>
            </div>
            {ov && (
              <div className="font-mono text-xs text-[#78716C] md:pb-1.5 md:text-right">
                <div className="uppercase tracking-[0.2em]">Reporting period</div>
                <div className="mt-1 text-sm text-[#1C1917]">
                  {ov.period.start === ov.period.end
                    ? ov.period.start
                    : `${ov.period.start} → ${ov.period.end}`}
                </div>
                <div className="mt-0.5">times in UTC</div>
              </div>
            )}
          </div>
        </header>

        {/* ============ Filters ============ */}
        <div className="flex flex-wrap items-end gap-3 border-y border-[#E7E5E4] py-3">
          <div className="w-40">
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-[#78716C]">Period</label>
            <Select value={period} onValueChange={(v) => { setPeriod(v); setDeptPage(1); setUniPage(1); }}>
              <SelectTrigger className="h-9 border-[#D6D3D1] bg-white focus-visible:ring-[#166534]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {PERIODS.map((p) => (
                  <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {period === "custom" && (
            <>
              <div className="w-40">
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-[#78716C]">Start date</label>
                <Input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)}
                  className="h-9 border-[#D6D3D1] bg-white focus-visible:ring-[#166534]" />
              </div>
              <div className="w-40">
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-[#78716C]">End date</label>
                <Input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)}
                  className="h-9 border-[#D6D3D1] bg-white focus-visible:ring-[#166534]" />
              </div>
            </>
          )}

          <div className="w-52">
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-[#78716C]">University</label>
            <Select value={universityId} onValueChange={(v) => { setUniversityId(v); setUniPage(1); }}>
              <SelectTrigger className="h-9 border-[#D6D3D1] bg-white focus-visible:ring-[#166534]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All universities</SelectItem>
                {universities.map((u) => (
                  <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-52">
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-[#78716C]">Department</label>
            <Select value={departmentId} onValueChange={(v) => { setDepartmentId(v); setDeptPage(1); }}>
              <SelectTrigger className="h-9 border-[#D6D3D1] bg-white focus-visible:ring-[#166534]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All departments</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            variant="outline"
            onClick={() => { loadBreakdown(); loadTables(); }}
            className="ml-auto h-9 border-[#1C1917] bg-transparent font-mono text-[11px] uppercase tracking-[0.14em] text-[#1C1917] hover:bg-[#1C1917] hover:text-white"
          >
            Refresh
          </Button>
        </div>

        {error && (
          <div className="flex items-center gap-2 border border-[#9F1239] bg-[#FDF2F4] p-3 text-sm text-[#9F1239]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {/* ============ Tabs ============ */}
        <div className="flex gap-1 border-b border-[#E7E5E4]">
          {([
            { key: "overview" as const, label: "Overview" },
            { key: "study" as const, label: "Study" },
          ]).map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`border-b-2 px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] transition-colors ${
                activeTab === tab.key
                  ? "border-[#166534] text-[#166534]"
                  : "border-transparent text-[#78716C] hover:text-[#1C1917]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* ============ Body ============ */}
        {activeTab === "overview" && (
          loading && !summary ? (
            <div className="flex items-center justify-center py-24 text-[#78716C]">
              <Loader2 className="h-7 w-7 animate-spin" />
            </div>
          ) : (
          <>
            {/* ---- Hero trio ---- */}
            <section className="grid grid-cols-1 gap-px border border-[#E7E5E4] bg-[#E7E5E4] sm:grid-cols-3">
              <figure className="bg-white p-6">
                <figcaption className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#78716C]">
                  Registered students
                </figcaption>
                <dd className="mt-3 font-mono text-4xl font-medium tabular-nums md:text-5xl">
                  {fmt(summary?.registered_students)}
                </dd>
                <p className="mt-2 text-xs text-[#78716C]">accounts on Ofijan</p>
              </figure>

              <figure className="bg-white p-6">
                <figcaption className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#166534]">
                  Active students
                </figcaption>
                <dd className="mt-3 flex flex-wrap items-baseline gap-3 font-mono text-4xl font-medium tabular-nums md:text-5xl">
                  {fmt(summary?.active_students)}
                  {typeof changePct === "number" && changePct !== 0 && (
                    <span className={`font-mono text-sm font-medium ${changePct >= 0 ? "text-[#166534]" : "text-[#9F1239]"}`}>
                      {changePct >= 0 ? "+" : ""}{changePct}%
                    </span>
                  )}
                </dd>
                <p className="mt-2 text-xs text-[#78716C]">
                  {comparison ? `previous period: ${fmt(comparison.previous_period_active_students)}` : "studied at least once"}
                </p>
              </figure>

              <figure className="bg-white p-6">
                <figcaption className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#78716C]">
                  Activity rate
                </figcaption>
                <dd className="mt-3 font-mono text-4xl font-medium tabular-nums md:text-5xl">
                  {summary ? `${rate}%` : "—"}
                </dd>
                <p className="mt-2 text-xs text-[#78716C]">active ÷ registered</p>
              </figure>
            </section>

            {/* ---- Signature: the census tally ---- */}
            {summary && (
              <CensusTally registered={summary.registered_students} active={summary.active_students} />
            )}

            {/* ---- Annex line: secondary counts, stated quietly ---- */}
            {summary && (
              <p className="font-mono text-xs text-[#78716C]">
                New students {fmt(summary.new_students)} · Signed in, not active {fmt(loggedNotActive)} · Activities recorded {fmt(summary.total_activities)} · Active universities {fmt(summary.active_universities)} · Active departments {fmt(summary.active_departments)}
              </p>
            )}

            {/* ---- Trend + feature engagement ---- */}
            <section className="grid grid-cols-1 gap-8 lg:grid-cols-5">
              <div className="lg:col-span-3">
                <SectionTitle>Active students over time</SectionTitle>
                <TrendChart buckets={buckets} />
              </div>
              <div className="lg:col-span-2">
                <SectionTitle>Where engagement happens</SectionTitle>
                <FeatureBars features={features} />
              </div>
            </section>

            {/* ---- Ledger tables ---- */}
            <LedgerTableCard
              title="Departments"
              search={deptSearchInput}
              onSearch={(v) => { setDeptSearchInput(v); setDeptPage(1); }}
              sort={deptSort}
              onSort={setDeptSort}
              table={deptTable}
              page={deptPage}
              onPage={setDeptPage}
              loading={tablesLoading}
            />

            <LedgerTableCard
              title="Universities"
              search={uniSearchInput}
              onSearch={(v) => { setUniSearchInput(v); setUniPage(1); }}
              sort={uniSort}
              onSort={setUniSort}
              table={uniTable}
              page={uniPage}
              onPage={setUniPage}
              loading={tablesLoading}
            />
          </>
        ))}

        {/* ============ Study Tab ============ */}
        {activeTab === "study" && <StudyTimeTab filterParams={filterParams} />}
      </div>
    </div>
  );
}

/* ============================ signature: census tally ============================ */

/**
 * One mark = one distinct student (scaled). Filled marks: active.
 * Ghost marks: registered but did not study this period.
 * The mark count is capped so even 2,454 students stays readable.
 */
function CensusTally({ registered, active }: { registered: number; active: number }) {
  const MAX_MARKS = 160;
  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setAnimate(true));
    return () => cancelAnimationFrame(raf);
  }, [registered, active]);

  const scale = Math.max(1, Math.ceil(registered / MAX_MARKS));
  const activeMarks = Math.min(MAX_MARKS, Math.ceil(active / scale));
  const ghostMarks = Math.min(MAX_MARKS, Math.ceil(registered / scale)) - activeMarks;
  const total = Math.max(0, activeMarks + ghostMarks);

  const reduced =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  return (
    <section aria-label={`Census tally: ${active} of ${registered} students active`} className="border border-[#E7E5E4] bg-white p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#78716C]">
          Census — one mark per student
        </p>
        <p className="font-mono text-[10px] text-[#78716C]">
          1 mark = {fmt(scale)} {scale === 1 ? "student" : "students"}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap gap-[3px]">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={`block h-4 w-4 rounded-[2px] transition-colors duration-500 ${
              i < activeMarks ? "bg-[#166534]" : "bg-[#E7E5E4]"
            }`}
            style={
              reduced || !animate
                ? undefined
                : { transitionDelay: `${Math.min(i * 4, 700)}ms` }
            }
          />
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 font-mono text-[11px] text-[#57534E]">
        <span className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#166534]" />
          {fmt(active)} active
        </span>
        <span className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#E7E5E4]" />
          {fmt(Math.max(0, registered - active))} did not study this period
        </span>
      </div>
    </section>
  );
}

/* ============================ trend chart ============================ */

function TrendChart({ buckets }: { buckets: TrendBucket[] }) {
  const peak = Math.max(1, ...buckets.map((b) => b.active_students));

  if (buckets.length === 0) {
    return <EmptyPlot label="No activity recorded in this period." />;
  }

  return (
    <div className="border border-[#E7E5E4] bg-white p-6">
      <div className="flex items-end gap-[3px] sm:gap-1" style={{ height: 180 }} aria-hidden>
        {buckets.map((b) => {
          const h = Math.max(2, Math.round((b.active_students / peak) * 180));
          return (
            <div key={b.date} className="group relative flex-1" style={{ height: "100%" }}>
              {/* baseline-anchored column */}
              <div
                className="absolute bottom-0 w-full bg-[#1C1917] transition-colors group-hover:bg-[#166534]"
                style={{ height: h }}
              />
              <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap border border-[#1C1917] bg-white px-2 py-1 font-mono text-[10px] text-[#1C1917] group-hover:block">
                {b.date}: {fmt(b.active_students)}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between font-mono text-[10px] text-[#78716C]">
        <span>{buckets[0]?.date}</span>
        <span>peak {fmt(peak)} · per day</span>
        <span>{buckets[buckets.length - 1]?.date}</span>
      </div>
    </div>
  );
}

/* ============================ feature bars ============================ */

function FeatureBars({ features }: { features: FeatureRow[] }) {
  if (features.length === 0) {
    return <EmptyPlot label="No feature activity recorded in this period." />;
  }

  const max = Math.max(1, ...features.map((f) => f.unique_students));

  return (
    <div className="border border-[#E7E5E4] bg-white p-6">
      <ul className="space-y-4">
        {features.map((f) => (
          <li key={f.feature}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm text-[#1C1917]">{FEATURE_LABELS[f.feature] ?? f.feature}</span>
              <span className="font-mono text-sm tabular-nums text-[#1C1917]">{fmt(f.unique_students)}</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full bg-[#E7E5E4]">
              <div className="h-full bg-[#1C1917]" style={{ width: `${(f.unique_students / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 font-mono text-[10px] text-[#78716C]">
        unique students per feature · a student may appear in several
      </p>
    </div>
  );
}

/* ============================ study time tab ============================ */

function StudyTimeTab({ filterParams }: { filterParams: Record<string, string> }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const prevParams = useRef("");

  useEffect(() => {
    const key = JSON.stringify(filterParams);
    if (key === prevParams.current && data) return;
    prevParams.current = key;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await studyAdminApi.getStudyTime(filterParams);
        if (!cancelled) setData((res as any)?.data ?? res);
      } catch (err: any) {
        if (!cancelled) setError(err?.message || "Failed to load study time analytics.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [filterParams.period, filterParams.start_date, filterParams.end_date, filterParams.department_id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-[#78716C]">
        <Loader2 className="h-7 w-7 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center gap-2 border border-[#9F1239] bg-[#FDF2F4] p-3 text-sm text-[#9F1239]">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        {error}
      </div>
    );
  }

  const totals = data?.totals ?? { total_active_seconds: 0, total_notes_completed: 0, avg_session_seconds: 0, departments_with_activity: 0 };
  const depts = data?.departments ?? [];

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <section className="grid grid-cols-1 gap-px border border-[#E7E5E4] bg-[#E7E5E4] sm:grid-cols-3">
        <figure className="bg-white p-6">
          <figcaption className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#78716C]">Total active study time</figcaption>
          <dd className="mt-3 font-mono text-3xl font-medium tabular-nums md:text-4xl">{fmtDuration(totals.total_active_seconds)}</dd>
        </figure>
        <figure className="bg-white p-6">
          <figcaption className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#78716C]">Avg. session duration</figcaption>
          <dd className="mt-3 font-mono text-3xl font-medium tabular-nums md:text-4xl">{fmtDuration(totals.avg_session_seconds)}</dd>
        </figure>
        <figure className="bg-white p-6">
          <figcaption className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#78716C]">Notes completed</figcaption>
          <dd className="mt-3 font-mono text-3xl font-medium tabular-nums md:text-4xl">{fmt(totals.total_notes_completed)}</dd>
        </figure>
      </section>

      {/* Department breakdown table */}
      <section className="border border-[#E7E5E4] bg-white">
        <header className="border-b border-[#E7E5E4] px-6 py-4">
          <h2 className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#1C1917]">Study Time by Department</h2>
          <p className="mt-1 font-mono text-[10px] text-[#78716C]">
            {totals.departments_with_activity} departments with activity in this period
          </p>
        </header>
        <div className="px-6 py-2">
          {depts.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#78716C]">No reading sessions in this period.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full font-mono text-[13px]">
                <thead>
                  <tr className="border-b border-[#1C1917] text-left text-[10px] uppercase tracking-[0.14em] text-[#78716C]">
                    <th className="py-2 pr-3 font-medium">Department</th>
                    <th className="py-2 pr-3 text-right font-medium">Active study time</th>
                    <th className="py-2 pr-3 text-right font-medium">Avg. session</th>
                    <th className="py-2 pr-3 text-right font-medium">Notes completed</th>
                  </tr>
                </thead>
                <tbody>
                  {depts.map((d: any) => (
                    <tr key={d.dept_id} className="border-b border-[#F5F5F4] hover:bg-[#FAF9F6]">
                      <td className="py-2.5 pr-3 max-w-[16rem] truncate font-sans text-[13px] text-[#1C1917]">{d.dept_name}</td>
                      <td className="py-2.5 pr-3 text-right font-medium tabular-nums text-[#166534]">{fmtDuration(d.total_active_seconds)}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-[#57534E]">{fmtDuration(d.avg_session_seconds)}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-[#57534E]">{fmt(d.notes_completed)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}


/* ============================ ledger table ============================ */

function LedgerTableCard({ title, search, onSearch, sort, onSort, table, page, onPage, loading }: {
  title: string;
  search: string;
  onSearch: (v: string) => void;
  sort: string;
  onSort: (v: string) => void;
  table: GroupTable | null;
  page: number;
  onPage: (p: number) => void;
  loading: boolean;
}) {
  const rows = table?.data ?? [];

  return (
    <section className="border border-[#E7E5E4] bg-white">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E5E4] px-6 py-4">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#1C1917]">{title}</h2>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-[#A8A29E]" />
            <Input
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              placeholder={`Search ${title.toLowerCase()}…`}
              className="h-8 w-48 border-[#D6D3D1] bg-white pl-8 font-mono text-xs focus-visible:ring-[#166534]"
            />
          </div>
          <Select value={sort} onValueChange={onSort}>
            <SelectTrigger className="h-8 w-44 border-[#D6D3D1] bg-white font-mono text-xs focus-visible:ring-[#166534]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="active_students">Sort: Active students</SelectItem>
              <SelectItem value="registered_students">Sort: Registered</SelectItem>
              <SelectItem value="activity_rate">Sort: Activity rate</SelectItem>
              <SelectItem value="total_activities">Sort: Activities</SelectItem>
              <SelectItem value="change_percentage">Sort: Change</SelectItem>
              <SelectItem value="name">Sort: Name</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </header>

      <div className="px-6 py-2">
        {loading && rows.length === 0 ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-[#78716C]" />
          </div>
        ) : rows.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#78716C]">
            No rows for this period. Try a wider period or clear the filters.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full font-mono text-[13px]">
                <thead>
                  <tr className="border-b border-[#1C1917] text-left text-[10px] uppercase tracking-[0.14em] text-[#78716C]">
                    <th className="py-2 pr-3 font-medium">Rank</th>
                    <th className="py-2 pr-3 font-medium">Name</th>
                    <th className="py-2 pr-3 text-right font-medium">Registered</th>
                    <th className="py-2 pr-3 text-right font-medium">Active</th>
                    <th className="py-2 pr-3 text-right font-medium">Inactive</th>
                    <th className="py-2 pr-3 text-right font-medium">Rate</th>
                    <th className="py-2 pr-3 text-right font-medium">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={`${r.id ?? "unknown"}-${i}`} className="border-b border-[#F5F5F4] hover:bg-[#FAF9F6]">
                      <td className="py-2.5 pr-3 text-[#A8A29E]">{r.rank ?? "—"}</td>
                      <td className="py-2.5 pr-3 max-w-[16rem] truncate font-sans text-[13px] text-[#1C1917]">{r.name}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-[#57534E]">{fmt(r.registered_students)}</td>
                      <td className="py-2.5 pr-3 text-right font-medium tabular-nums text-[#166534]">{fmt(r.active_students)}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-[#78716C]">{fmt(r.inactive_students)}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-[#57534E]">{r.activity_rate}%</td>
                      <td className={`py-2.5 text-right tabular-nums ${r.change_percentage >= 0 ? "text-[#166534]" : "text-[#9F1239]"}`}>
                        {r.change_percentage >= 0 ? "+" : ""}{r.change_percentage}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {table && table.last_page > 1 && (
              <div className="flex items-center justify-between py-3 font-mono text-xs text-[#78716C]">
                <span>Page {table.current_page} of {table.last_page} · {fmt(table.total)} rows</span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => onPage(page - 1)}
                    className="h-8 border-[#D6D3D1] hover:border-[#1C1917]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= table.last_page}
                    onClick={() => onPage(page + 1)}
                    className="h-8 border-[#D6D3D1] hover:border-[#1C1917]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/* ============================ helpers ============================ */

function fmt(n?: number): string {
  return (n ?? 0).toLocaleString();
}

function computeRate(summary?: EngagementSummary): number {
  if (!summary || summary.registered_students <= 0) return 0;
  const rate = (summary.active_students / summary.registered_students) * 100;
  // Keep sub-1% rates honest (0.12% must not round to a flat 0%).
  return rate >= 10 ? Math.round(rate) : Math.round(rate * 10) / 10;
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-3 font-mono text-[11px] uppercase tracking-[0.2em] text-[#78716C]">
      {children}
    </h2>
  );
}

function EmptyPlot({ label }: { label: string }) {
  return (
    <div className="border border-[#E7E5E4] bg-white p-10 text-center">
      <p className="text-sm text-[#78716C]">{label}</p>
      <p className="mt-1 font-mono text-xs text-[#A8A29E]">Widen the period to see more.</p>
    </div>
  );
}

/* fetchApi unwraps the envelope; accept both the paginated object and a
   full envelope so the tables survive future client changes. */
function asGroupTable(raw: unknown): GroupTable {
  const r = raw as any;
  if (r && Array.isArray(r.data) && typeof r.total !== "undefined") return r as GroupTable;
  if (r?.data && Array.isArray(r.data.data)) return r.data as GroupTable;
  return { data: [], current_page: 1, last_page: 1, total: 0 };
}
