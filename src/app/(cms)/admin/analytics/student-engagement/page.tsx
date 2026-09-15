"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { adminApi, universityApi, departmentApi } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  Users,
  UserPlus,
  UserX,
  Building2,
  GraduationCap,
  Activity,
  TrendingUp,
  TrendingDown,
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
  const ChangeIcon = changePct >= 0 ? TrendingUp : TrendingDown;

  return (
    <div className="space-y-6 p-4 md:p-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Activity className="h-6 w-6 text-indigo-500" />
            Student Engagement
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Unique students with meaningful learning activity — derived from exams, short notes, study plans, sessions and quizzes.
          </p>
        </div>
        {ov && (
          <div className="text-sm text-slate-500">
            {ov.period.start === ov.period.end
              ? ov.period.start
              : `${ov.period.start} → ${ov.period.end}`}{" "}
            · UTC
          </div>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 flex flex-wrap items-end gap-3">
          <div className="w-40">
            <label className="text-xs font-medium text-slate-500 mb-1 block">Period</label>
            <Select value={period} onValueChange={(v) => { setPeriod(v); setDeptPage(1); setUniPage(1); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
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
                <label className="text-xs font-medium text-slate-500 mb-1 block">Start date</label>
                <Input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
              </div>
              <div className="w-40">
                <label className="text-xs font-medium text-slate-500 mb-1 block">End date</label>
                <Input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
              </div>
            </>
          )}

          <div className="w-52">
            <label className="text-xs font-medium text-slate-500 mb-1 block">University</label>
            <Select value={universityId} onValueChange={(v) => { setUniversityId(v); setUniPage(1); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All universities</SelectItem>
                {universities.map((u) => (
                  <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-52">
            <label className="text-xs font-medium text-slate-500 mb-1 block">Department</label>
            <Select value={departmentId} onValueChange={(v) => { setDepartmentId(v); setDeptPage(1); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All departments</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button variant="outline" onClick={() => { loadBreakdown(); loadTables(); }} className="ml-auto">
            Refresh
          </Button>
        </CardContent>
      </Card>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-sm">
          <AlertTriangle className="h-4 w-4" />
          {error}
        </div>
      )}

      {/* Summary cards */}
      {loading && !summary ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          <MetricCard
            icon={<Users className="h-4 w-4 text-indigo-500" />}
            label="Active Students"
            value={summary?.active_students ?? 0}
            change={changePct}
            hint={comparison ? `vs previous: ${comparison.previous_period_active_students}` : undefined}
          />
          <MetricCard
            icon={<UserPlus className="h-4 w-4 text-emerald-500" />}
            label="New Students"
            value={summary?.new_students ?? 0}
          />
          <MetricCard
            icon={<UserX className="h-4 w-4 text-rose-500" />}
            label="Inactive Students"
            value={summary?.inactive_students ?? 0}
          />
          <MetricCard
            icon={<Activity className="h-4 w-4 text-sky-500" />}
            label="Total Activities"
            value={summary?.total_activities ?? 0}
          />
          <MetricCard
            icon={<Building2 className="h-4 w-4 text-violet-500" />}
            label="Active Universities"
            value={summary?.active_universities ?? 0}
          />
          <MetricCard
            icon={<GraduationCap className="h-4 w-4 text-amber-500" />}
            label="Active Departments"
            value={summary?.active_departments ?? 0}
          />
        </div>
      )}

      {/* Registered vs Active + activity rate */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-1">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-600">Registered vs Active</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-slate-900">
              {summary ? `${computeRate(summary)}%` : "-"}
            </div>
            <p className="text-xs text-slate-500 mt-1">Activity rate this period</p>
            <div className="mt-3 h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-indigo-500 rounded-full transition-all"
                style={{ width: `${Math.min(100, computeRate(summary))}%` }}
              />
            </div>
            <p className="text-xs text-slate-500 mt-2">
              {summary?.active_students ?? 0} of {summary?.registered_students ?? 0} registered students engaged
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-0">
            <CardTitle className="text-sm font-semibold text-slate-600">Active Students Over Time</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={buckets} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v: string) => (v.length > 10 ? v.slice(0, 7) : v)} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="active_students" name="Active students" stroke="#6366f1" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="activities" name="Activities" stroke="#94a3b8" strokeWidth={1.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Feature engagement + top departments/universities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-0">
            <CardTitle className="text-sm font-semibold text-slate-600">Engagement by Feature</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={features.map((f) => ({ ...f, label: FEATURE_LABELS[f.feature] ?? f.feature }))} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="unique_students" name="Unique students" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <TopGroupsCard
          title="Top Departments by Active Students"
          rows={[...(deptTable?.data ?? [])].sort((a, b) => b.active_students - a.active_students).slice(0, 5)}
        />
        <TopGroupsCard
          title="Top Universities by Active Students"
          rows={[...(uniTable?.data ?? [])].sort((a, b) => b.active_students - a.active_students).slice(0, 5)}
        />
      </div>

      {/* Department table */}
      <GroupTableCard
        title="Department Engagement"
        search={deptSearchInput}
        onSearch={(v) => { setDeptSearchInput(v); setDeptPage(1); }}
        sort={deptSort}
        onSort={setDeptSort}
        table={deptTable}
        page={deptPage}
        onPage={setDeptPage}
        loading={tablesLoading}
      />

      {/* University table */}
      <GroupTableCard
        title="University Engagement"
        search={uniSearchInput}
        onSearch={(v) => { setUniSearchInput(v); setUniPage(1); }}
        sort={uniSort}
        onSort={setUniSort}
        table={uniTable}
        page={uniPage}
        onPage={setUniPage}
        loading={tablesLoading}
      />
    </div>
  );
}

/* ============================ helpers ============================ */

function computeRate(summary?: EngagementSummary): number {
  if (!summary || summary.registered_students <= 0) return 0;
  const rate = (summary.active_students / summary.registered_students) * 100;
  // Keep sub-1% rates honest (0.12% must not round to a flat 0%).
  return rate >= 10 ? Math.round(rate) : Math.round(rate * 10) / 10;
}

/* fetchApi unwraps the envelope; accept both the paginated object and a
   full envelope so the tables survive future client changes. */
function asGroupTable(raw: unknown): GroupTable {
  const r = raw as any;
  if (r && Array.isArray(r.data) && typeof r.total !== "undefined") return r as GroupTable;
  if (r?.data && Array.isArray(r.data.data)) return r.data as GroupTable;
  return { data: [], current_page: 1, last_page: 1, total: 0 };
}

function MetricCard({ icon, label, value, change, hint }: {
  icon: React.ReactNode;
  label: string;
  value: number;
  change?: number;
  hint?: string;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-slate-500">
          {icon}
          <span className="text-xs font-medium uppercase tracking-wide">{label}</span>
        </div>
        <div className="mt-2 text-2xl font-bold text-slate-900">{value.toLocaleString()}</div>
        {typeof change === "number" && change !== 0 && (
          <div className={`mt-1 flex items-center gap-1 text-xs font-medium ${change >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
            <ChangePctIcon up={change >= 0} />
            {Math.abs(change)}%
            {hint && <span className="text-slate-400 font-normal ml-1">{hint}</span>}
          </div>
        )}
        {typeof change === "number" && change === 0 && hint && (
          <div className="mt-1 text-xs text-slate-400">{hint}</div>
        )}
      </CardContent>
    </Card>
  );
}

function ChangePctIcon({ up }: { up: boolean }) {
  return up ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />;
}

function TopGroupsCard({ title, rows }: { title: string; rows: GroupRow[] }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold text-slate-600">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-slate-400 py-8 text-center">No engagement data for this period.</p>
        ) : (
          <div className="space-y-3">
            {rows.map((r, i) => (
              <div key={`${r.id ?? "unknown"}-${i}`} className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800 truncate">{r.name}</p>
                  <p className="text-xs text-slate-400">{r.total_activities.toLocaleString()} activities</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-bold text-slate-900">{r.active_students.toLocaleString()}</p>
                  <p className={`text-xs ${r.change_percentage >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                    {r.change_percentage >= 0 ? "+" : ""}{r.change_percentage}%
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function GroupTableCard({ title, search, onSearch, sort, onSort, table, page, onPage, loading }: {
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
    <Card>
      <CardHeader className="pb-2 flex flex-row items-center justify-between flex-wrap gap-2">
        <CardTitle className="text-sm font-semibold text-slate-600">{title}</CardTitle>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-2.5 top-2.5" />
            <Input
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Search name…"
              className="pl-8 w-48 h-9"
            />
          </div>
          <Select value={sort} onValueChange={onSort}>
            <SelectTrigger className="w-44 h-9"><SelectValue /></SelectTrigger>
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
      </CardHeader>
      <CardContent>
        {loading && rows.length === 0 ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
          </div>
        ) : rows.length === 0 ? (
          <p className="text-sm text-slate-400 py-10 text-center">
            No {title.toLowerCase()} data for this period. Try a wider period or clear filters.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
                    <th className="py-2 pr-3 font-medium">Rank</th>
                    <th className="py-2 pr-3 font-medium">Name</th>
                    <th className="py-2 pr-3 font-medium text-right">Registered</th>
                    <th className="py-2 pr-3 font-medium text-right">Active</th>
                    <th className="py-2 pr-3 font-medium text-right">Inactive</th>
                    <th className="py-2 pr-3 font-medium text-right">Rate</th>
                    <th className="py-2 pr-3 font-medium text-right">Activities</th>
                    <th className="py-2 font-medium text-right">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={`${r.id ?? "unknown"}-${i}`} className="border-b border-slate-50 hover:bg-slate-50/60">
                      <td className="py-2.5 pr-3 text-slate-400">{r.rank ?? "—"}</td>
                      <td className="py-2.5 pr-3 font-medium text-slate-800">{r.name}</td>
                      <td className="py-2.5 pr-3 text-right text-slate-600">{r.registered_students.toLocaleString()}</td>
                      <td className="py-2.5 pr-3 text-right font-semibold text-slate-900">{r.active_students.toLocaleString()}</td>
                      <td className="py-2.5 pr-3 text-right text-slate-500">{r.inactive_students.toLocaleString()}</td>
                      <td className="py-2.5 pr-3 text-right text-slate-600">{r.activity_rate}%</td>
                      <td className="py-2.5 pr-3 text-right text-slate-600">{r.total_activities.toLocaleString()}</td>
                      <td className={`py-2.5 text-right font-medium ${r.change_percentage >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                        {r.change_percentage >= 0 ? "+" : ""}{r.change_percentage}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {table && table.last_page > 1 && (
              <div className="mt-3 flex items-center justify-between text-sm text-slate-500">
                <span>Page {table.current_page} of {table.last_page} · {table.total.toLocaleString()} rows</span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="sm" disabled={page >= table.last_page} onClick={() => onPage(page + 1)}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
