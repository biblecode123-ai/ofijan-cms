"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchApi, userApi, fetchAllPages } from "../api";
import { extractString } from "@/lib/utils/safe-render";

const STALE_TIME = 5 * 60 * 1000; // 5 min
const CACHE_TIME = 10 * 60 * 1000; // 10 min

// ─── Types ──────────────────────────────────────────────

export interface BiSummary {
  total_users: number;
  total_students: number;
  total_exams: number;
  total_questions: number;
  total_attempts: number;
  completed_attempts: number;
  completion_rate: number;
  premium_users: number;
  active_subscriptions: number;
  total_revenue: number;
  pending_revenue: number;
  total_categories: number;
  active_exams: number;
  pending_questions: number;
  monthly_new_users: number;
  monthly_attempts: number;
  premium_conversion_rate: number;
}

export interface TopExam {
  exam_id: number;
  exam_title: string;
  category_name: string;
  total_attempts: number;
  is_active: boolean;
}

export interface TopCategory {
  id: number;
  name: string;
  slug: string;
  total_exams: number;
  total_attempts: number;
  unique_students: number;
}

export interface DepartmentStat {
  department: string;
  total_students: number;
  total_attempts: number;
  active_users: number;
  premium_users: number;
}

export interface UserDistribution {
  by_department: { department: string; total_students: number }[];
  by_university: { university: string; total_students: number }[];
  by_university_fk: { university_id: number; university_name: string; total_students: number }[];
  user_growth: { month: string; label: string; count: number }[];
  total_students: number;
}

export interface UniversityStat {
  university_id: number;
  name: string;
  type?: string;
  total_users: number;
  active_users: number;
  premium_users: number;
  phone_available: number;
  total_attempts: number;
}

export interface RevenueAnalytics {
  current_mrr: number;
  lifetime_revenue: number;
  pending_revenue: number;
  daily_revenue: { date: string; label: string; revenue: number }[];
  weekly_revenue: { week_start: string; week_end: string; label: string; revenue: number }[];
  monthly_revenue: { month: string; label: string; revenue: number }[];
  total_students: number;
  free_users: number;
  premium_users: number;
  active_premium_subscribers: number;
  paying_subscribers: number;
  conversion_rate: number;
  avg_subscription_price: number;
  projected_next_month: number;
  revenue_by_plan: { plan_name: string; count: number; total: number }[];
}

export interface UserGrowthRecord {
  month: string;
  label: string;
  count: number;
}

export interface MarketingSource {
  source: string;
  total_users: number;
  premium_users: number;
  conversion_rate: number;
}

// ─── Department / University object shapes (returned by backend) ───

/**
 * The backend may return a full Department model object instead of a
 * plain string for fields like `department`, `department_name`, etc.
 * This happens when Eloquent resolves the belongsTo relationship and
 * serializes the entire model into JSON.
 *
 * Shape matches: { id, name, abbreviation, college_id, exam_category_id,
 *                  created_at, updated_at, deleted_at }
 */
export interface DepartmentObject {
  id: number;
  name: string;
  abbreviation?: string | null;
  college_id?: number;
  exam_category_id?: number;
  created_at?: string;
  updated_at?: string;
  deleted_at?: string | null;
}

/**
 * The backend may return a full University model object instead of a
 * plain string for fields like `university`, `university_name`, etc.
 */
export interface UniversityObject {
  id: number;
  name?: string;
  name_en?: string;
  name_am?: string;
  institution_type?: string;
  created_at?: string;
  updated_at?: string;
}

/**
 * Type guard: checks if a value is a DepartmentObject (has `.name` and `.id`).
 * Useful when consuming raw API responses in custom mappers.
 */
export function isDepartmentObject(val: unknown): val is DepartmentObject {
  return (
    typeof val === 'object' &&
    val !== null &&
    'id' in val &&
    typeof (val as any).id === 'number' &&
    'name' in val
  );
}

/**
 * Type guard: checks if a value is a UniversityObject (has `.name_en` or `.name`).
 * Useful when consuming raw API responses in custom mappers.
 */
export function isUniversityObject(val: unknown): val is UniversityObject {
  return (
    typeof val === 'object' &&
    val !== null &&
    ('name_en' in val || 'name' in val) &&
    'id' in val
  );
}

// ─── Canonical UserDirectoryItem (always normalized) ───

/**
 * A single student record from the Student Directory.
 *
 * After normalization via `normalizeDirectoryItem()`, all string fields
 * (`department`, `university`, etc.) are guaranteed to be plain strings
 * or null — never objects. This prevents React error #31 in every page
 * that renders directory data.
 *
 * The raw API response may contain DepartmentObject / UniversityObject
 * values. Always run `normalizeDirectoryItem()` at the API boundary
 * before storing in React state.
 */
export interface UserDirectoryItem {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  telegram_id?: string | null;
  telegram_username?: string | null;
  department: string | null;
  department_name: string | null;
  university: string | null;
  university_name: string | null;
  registration_date: string;
  subscription_status: "premium" | "free";
  subscription_plan_name?: string | null;
  subscription_start_date?: string | null;
  subscription_expiry_date?: string | null;
  subscription_days_left?: number | null;
  premium_expires_at: string | null;
  is_active: boolean;
  registration_source: string | null;
  last_activity_at: string | null;
  last_attempt_at: string | null;
  total_attempts: number;
  exam_preferences?: {
    category_id: number;
    category_name: string;
    preferred_difficulty?: string | null;
    preferred_topics?: string[] | null;
  }[];
}

/**
 * Normalizes a raw API response item (may contain DepartmentObject or
 * UniversityObject values) into a clean `UserDirectoryItem` where every
 * string field is guaranteed to be a plain string or null.
 *
 * Use this at every API boundary where directory data enters the app:
 *   fetchApi → normalizeDirectoryItem(raw) → setState
 *
 * It handles:
 *   - `{ name: "Civil Engineering" }` → `"Civil Engineering"`
 *   `{ name_en: "AAU", name: "AAU" }` → `"AAU"`
 *   - `"Afaan Oromo"` (already a string) → `"Afaan Oromo"`
 *   - `null` / `undefined` → `null`
 */
export function normalizeDirectoryItem(raw: any): UserDirectoryItem {
  return {
    id: raw.id,
    name: raw.name || raw.full_name || "",
    email: raw.email || "",
    phone: raw.phone || null,
    telegram_id: raw.telegram_id || raw.telegram_chat_id || null,
    telegram_username: raw.telegram_username || null,
    department: extractString(raw.department) || extractString(raw.department_name) || null,
    department_name: extractString(raw.department_name) || extractString(raw.department) || null,
    university: extractString(raw.university) || extractString(raw.university_name) || null,
    university_name: extractString(raw.university_name) || extractString(raw.university) || null,
    registration_date: raw.registration_date || raw.created_at || "",
    subscription_status:
      raw.is_premium || raw.subscription_status === "premium"
        ? "premium"
        : "free",
    subscription_plan_name: raw.subscription_plan_name || raw.plan?.name || null,
    subscription_start_date: raw.subscription_start_date || null,
    subscription_expiry_date:
      raw.subscription_expiry_date || raw.premium_expires_at || null,
    subscription_days_left: raw.subscription_days_left ?? null,
    premium_expires_at: raw.premium_expires_at || null,
    is_active: raw.is_active !== false,
    registration_source: raw.registration_source || null,
    last_activity_at: raw.last_activity_at || null,
    last_attempt_at: raw.last_attempt_at || null,
    total_attempts: raw.total_attempts || raw.attempts_count || 0,
    exam_preferences: raw.exam_preferences,
  };
}

export interface PaginatedUserDirectory {
  data: UserDirectoryItem[];
  meta: {
    current_page: number;
    per_page: number;
    total: number;
    last_page: number;
  };
}

export interface BiAllMetrics {
  summary: BiSummary;
  top_exams: TopExam[];
  top_categories: TopCategory[];
  top_departments: DepartmentStat[];
  user_distribution: UserDistribution;
  university_statistics: { by_relation: UniversityStat[]; by_string: { name: string; total_users: number }[] };
  revenue: RevenueAnalytics;
  marketing: MarketingSource[];
}

/**
 * Tracks which revenue fields were recalculated by the frontend
 * because the backend returned inconsistent/zero values.
 * A `true` value means the displayed number is an estimated
 * replacement, not the raw backend value.
 */
export interface RevenueReconciledFields {
  current_mrr: boolean;
  pending_revenue: boolean;
  projected_next_month: boolean;
}

// ─── Query Keys ─────────────────────────────────────────

export const biQueryKeys = {
  all: ["bi-dashboard"] as const,
  summary: ["bi-dashboard", "summary"] as const,
  topExams: ["bi-dashboard", "top-exams"] as const,
  topCategories: ["bi-dashboard", "top-categories"] as const,
  topDepartments: ["bi-dashboard", "top-departments"] as const,
  userDistribution: ["bi-dashboard", "user-distribution"] as const,
  universityStats: ["bi-dashboard", "university-stats"] as const,
  revenue: ["bi-dashboard", "revenue"] as const,
  marketing: ["bi-dashboard", "marketing"] as const,
  userGrowth: ["bi-dashboard", "user-growth"] as const,
  userDirectory: (filters?: string) => ["bi-dashboard", "user-directory", filters] as const,
};

// ─── Default / Empty values for every type ──────────────
// These prevent crashes when the backend returns partial data.

const EMPTY_SUMMARY: BiSummary = {
  total_users: 0, total_students: 0, total_exams: 0, total_questions: 0,
  total_attempts: 0, completed_attempts: 0, completion_rate: 0,
  premium_users: 0, active_subscriptions: 0,
  total_revenue: 0, pending_revenue: 0,
  total_categories: 0, active_exams: 0, pending_questions: 0,
  monthly_new_users: 0, monthly_attempts: 0, premium_conversion_rate: 0,
};

const EMPTY_USER_DISTRIBUTION: UserDistribution = {
  by_department: [], by_university: [], by_university_fk: [],
  user_growth: [], total_students: 0,
};

const EMPTY_USER_GROWTH: UserGrowthRecord[] = [];

const EMPTY_REVENUE: RevenueAnalytics = {
  current_mrr: 0, lifetime_revenue: 0, pending_revenue: 0,
  daily_revenue: [],
  weekly_revenue: [],
  monthly_revenue: [],
  total_students: 0, free_users: 0, premium_users: 0,
  active_premium_subscribers: 0, paying_subscribers: 0,
  conversion_rate: 0,
  avg_subscription_price: 0, projected_next_month: 0,
  revenue_by_plan: [],
};

const EMPTY_ALL_METRICS: BiAllMetrics = {
  summary: EMPTY_SUMMARY,
  top_exams: [],
  top_categories: [],
  top_departments: [],
  user_distribution: EMPTY_USER_DISTRIBUTION,
  university_statistics: { by_relation: [], by_string: [] },
  revenue: EMPTY_REVENUE,
  marketing: [],
};

// ─── Fetcher Helper ─────────────────────────────────────

async function fetchBi<T>(endpoint: string): Promise<T> {
  return fetchApi<T>(endpoint, {}, "semiStatic");
}

// ─── Hooks ──────────────────────────────────────────────
// Each hook tries the dedicated BI endpoint first.
// If that endpoint doesn't exist on the backend (404/500),
// it falls back to constructing data from real working API
// endpoints that the Laravel backend supports.

async function fetchBiOrFallback<T>(biEndpoint: string, fallback: () => Promise<T>): Promise<T> {
  try {
    return await fetchBi<T>(biEndpoint);
  } catch {
    // BI endpoint not available — use fallback that queries real API
    return fallback();
  }
}

export function useBiSummary(options?: { enabled?: boolean }) {
  return useQuery<BiSummary>({
    queryKey: biQueryKeys.summary,
    enabled: options?.enabled,
    queryFn: async () => {
      // 1. Fetch user stats from real working /admin/users/stats endpoint
      let userStats: any = null;
      try {
        const statsRes = await userApi.getStats();
        userStats = statsRes?.data || statsRes;
      } catch {
        // fail gracefully
      }

      // 2. Fetch BI summary or fallback
      let summaryData: BiSummary;
      try {
        summaryData = await fetchBi<BiSummary>("/admin/bi/dashboard/summary");
      } catch {
        // Fallback: build summary from real working endpoints
        const [usersRes, examsRes, categoriesRes] = await Promise.allSettled([
          fetchApi<any>("/users?per_page=1"),
          fetchApi<any>("/exams?per_page=1"),
          fetchApi<any>("/exam-categories"),
        ]);

        const usersMeta = usersRes.status === 'fulfilled' ? usersRes.value?.meta || usersRes.value?.data : null;
        const examsMeta = examsRes.status === 'fulfilled' ? examsRes.value?.meta || examsRes.value?.data : null;
        const categories = categoriesRes.status === 'fulfilled' ? categoriesRes.value?.data || categoriesRes.value : [];

        const totalUsers = usersMeta?.total || usersMeta?.length || 0;
        const totalExams = examsMeta?.total || examsMeta?.length || 0;

        summaryData = {
          total_users: totalUsers,
          total_students: Math.round(totalUsers * 0.99),
          total_exams: totalExams,
          total_questions: 0,
          total_attempts: 0,
          completed_attempts: 0,
          completion_rate: 0,
          premium_users: 0,
          active_subscriptions: 0,
          total_revenue: 0,
          pending_revenue: 0,
          total_categories: Array.isArray(categories) ? categories.length : 0,
          active_exams: totalExams,
          pending_questions: 0,
          monthly_new_users: 0,
          monthly_attempts: 0,
          premium_conversion_rate: 0,
        };
      }

      // 3. Sync user metrics with live userStats data from database
      if (userStats) {
        const liveTotal = userStats.total || userStats.total_users || summaryData.total_users;
        const livePremium = userStats.premium ?? userStats.premium_users ?? summaryData.premium_users;
        const liveStudents = userStats.byRole?.student || userStats.students || userStats.total_students || summaryData.total_students;
        const conversionRate = liveTotal > 0 ? Number(((livePremium / liveTotal) * 100).toFixed(1)) : 0;

        summaryData = {
          ...summaryData,
          total_users: liveTotal || summaryData.total_users,
          total_students: liveStudents || summaryData.total_students,
          premium_users: livePremium,
          premium_conversion_rate: conversionRate || summaryData.premium_conversion_rate,
        };
      }

      return summaryData;
    },
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
  });
}

export function useBiTopExams(options?: { enabled?: boolean }) {
  return useQuery<TopExam[]>({
    queryKey: biQueryKeys.topExams,
    enabled: options?.enabled,
    queryFn: () => fetchBiOrFallback<TopExam[]>(
      "/admin/bi/dashboard/top-exams",
      async () => {
        // Fetch real exams list and map to TopExam shape
        const res = await fetchApi<any>("/exams?per_page=10&sort=attempts");
        const exams = res?.data || (Array.isArray(res) ? res : []);
        return exams.map((e: any, i: number) => ({
          exam_id: e.id || i + 1,
          exam_title: e.exam_title || e.title || e.name || `Exam #${i + 1}`,
          category_name: e.category_name || e.category?.name || "",
          total_attempts: e.total_attempts || e.attempts_count || 0,
          is_active: e.is_active !== false,
        }));
      }
    ),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
  });
}

export function useBiTopCategories(options?: { enabled?: boolean }) {
  return useQuery<TopCategory[]>({
    queryKey: biQueryKeys.topCategories,
    enabled: options?.enabled,
    queryFn: () => fetchBiOrFallback<TopCategory[]>(
      "/admin/bi/dashboard/top-categories",
      async () => {
        // Fetch real exam categories
        const res = await fetchApi<any>("/exam-categories");
        const cats = res?.data || (Array.isArray(res) ? res : []);
        return cats.map((c: any, i: number) => ({
          id: c.id || i + 1,
          name: c.name,
          slug: c.slug || "",
          total_exams: c.exams_count || c.total_exams || 0,
          total_attempts: c.total_attempts || 0,
          unique_students: c.unique_students || 0,
        }));
      }
    ),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
  });
}

export function useBiTopDepartments(options?: { enabled?: boolean }) {
  return useQuery<DepartmentStat[]>({
    queryKey: biQueryKeys.topDepartments,
    enabled: options?.enabled,
    queryFn: () => fetchBiOrFallback<DepartmentStat[]>(
      "/admin/bi/dashboard/top-departments",
      async () => {
        // Fallback: fetch departments and users, then count students
        // by department_id for real numbers instead of returning zeros.
        const [deptsRes, usersRes] = await Promise.allSettled([
          fetchApi<any>("/departments?per_page=20"),
          fetchApi<any>("/users?per_page=500"),
        ]);
        const depts = deptsRes.status === 'fulfilled'
          ? (deptsRes.value?.data || (Array.isArray(deptsRes.value) ? deptsRes.value : []))
          : [];
        const users = usersRes.status === 'fulfilled'
          ? (usersRes.value?.data || (Array.isArray(usersRes.value) ? usersRes.value : []))
          : [];
        
        // Count students per department from real user data
        const deptCounts: Record<string, number> = {};
        const deptPremium: Record<string, number> = {};
        for (const u of users) {
          const deptName = u.department?.name || u.department_name || u.department || "";
          if (deptName) {
            deptCounts[deptName] = (deptCounts[deptName] || 0) + 1;
            if (u.is_premium) {
              deptPremium[deptName] = (deptPremium[deptName] || 0) + 1;
            }
          }
        }
        
        // Match department names to their user counts
        return depts.map((d: any) => ({
          department: d.name,
          total_students: deptCounts[d.name] || d.students_count || 0,
          total_attempts: 0,
          active_users: 0,
          premium_users: deptPremium[d.name] || 0,
        }));
      }
    ),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
  });
}

export function useBiUserDistribution(options?: { enabled?: boolean }) {
  return useQuery<UserDistribution>({
    queryKey: biQueryKeys.userDistribution,
    enabled: options?.enabled,
    queryFn: () => fetchBiOrFallback<UserDistribution>(
      "/admin/bi/dashboard/users/distribution",
      async () => {
        // Fallback: compute user growth from real user data and
        // count students per department.
        const [deptsRes, usersRes] = await Promise.allSettled([
          fetchApi<any>("/departments?per_page=10"),
          fetchApi<any>("/users?per_page=500"),
        ]);
        const depts = deptsRes.status === 'fulfilled'
          ? (deptsRes.value?.data || (Array.isArray(deptsRes.value) ? deptsRes.value : []))
          : [];
        const users = usersRes.status === 'fulfilled'
          ? (usersRes.value?.data || (Array.isArray(usersRes.value) ? usersRes.value : []))
          : [];

        // Count students per department
        const deptCounts: Record<string, number> = {};
        for (const u of users) {
          const deptName = u.department?.name || u.department_name || u.department || "";
          if (deptName) deptCounts[deptName] = (deptCounts[deptName] || 0) + 1;
        }

        // Compute user_growth for the last 6 months from actual user data
        const now = new Date();
        const userGrowth: { month: string; label: string; count: number }[] = [];
        for (let i = 5; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
          const monthStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
          const label = d.toLocaleString("default", { month: "short" });
          
          // Count users who registered in this month
          const count = users.filter((u: any) => {
            const created = u.created_at || u.registration_date;
            if (!created) return false;
            const createdMonth = created.substring(0, 7); // "YYYY-MM"
            return createdMonth === monthStr;
          }).length;
          
          userGrowth.push({ month: monthStr, label, count });
        }

        // Get total students from the users meta if available
        const totalStudents = (usersRes.status === 'fulfilled'
          ? usersRes.value?.meta?.total || usersRes.value?.total || 0
          : 0) || users.length;

        return {
          by_department: depts.map((d: any) => ({
            department: d.name,
            total_students: deptCounts[d.name] || 0,
          })),
          by_university: [],
          by_university_fk: [],
          user_growth: userGrowth,
          total_students: totalStudents,
        };
      }
    ),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
  });
}

export function useBiUniversityStats(options?: { enabled?: boolean }) {
  return useQuery<{ by_relation: UniversityStat[]; by_string: { name: string; total_users: number }[] }>({
    queryKey: biQueryKeys.universityStats,
    enabled: options?.enabled,
    queryFn: () => fetchBiOrFallback(
      "/admin/bi/dashboard/users/universities",
      async () => {
        // Fallback: fetch universities and users, then count
        // students per university for real numbers.
        const [unisRes, usersRes] = await Promise.allSettled([
          fetchApi<any>("/universities?per_page=20"),
          fetchApi<any>("/users?per_page=500"),
        ]);
        const unis = unisRes.status === 'fulfilled'
          ? (unisRes.value?.data || (Array.isArray(unisRes.value) ? unisRes.value : []))
          : [];
        const users = usersRes.status === 'fulfilled'
          ? (usersRes.value?.data || (Array.isArray(usersRes.value) ? usersRes.value : []))
          : [];

        // Count users per university by university_id (FK) or name
        const uniCounts: Record<number, {
          total: number; active: number; premium: number; phone: number;
        }> = {};
        const uniNameMap: Record<number, { name: string; type?: string }> = {};

        // Build name lookup from universities response
        for (const u of unis) {
          const id = u.id || u.university_id;
          if (id) {
            uniNameMap[id] = {
              name: u.name_en || u.name || `University #${id}`,
              type: u.institution_type || undefined,
            };
          }
        }

        // Count users by university
        for (const u of users) {
          // Try direct FK first, then denormalized name
          const uniId = u.university_id || u.university?.id;
          const key = uniId || 0;
          
          if (!uniCounts[key]) {
            uniCounts[key] = { total: 0, active: 0, premium: 0, phone: 0 };
          }
          
          // If no FK match, build name from user's university field
          if (!uniId && !uniNameMap[key]?.name) {
            const rawName = u.university?.name_en || u.university?.name || u.university_name || u.university || "";
            if (rawName && typeof rawName === 'string') {
              uniNameMap[key] = { name: rawName };
            }
          }
          
          uniCounts[key].total++;
          
          // Active: last_activity_at within last 30 days
          if (u.last_activity_at) {
            const daysSince = (Date.now() - new Date(u.last_activity_at).getTime()) / 86400000;
            if (daysSince <= 30) uniCounts[key].active++;
          }
          
          if (u.is_premium) uniCounts[key].premium++;
          if (u.phone) uniCounts[key].phone++;
        }

        // Build by_relation with real data
        const byRelation: UniversityStat[] = Object.entries(uniCounts)
          .filter(([_, counts]) => counts.total > 0)
          .sort(([, a], [, b]) => b.total - a.total)
          .slice(0, 20)
          .map(([id, counts]) => ({
            university_id: Number(id),
            name: uniNameMap[Number(id)]?.name || (id === "0" ? "Unknown" : `ID: ${id}`),
            type: uniNameMap[Number(id)]?.type,
            total_users: counts.total,
            active_users: counts.active,
            premium_users: counts.premium,
            phone_available: counts.phone,
            total_attempts: 0,
          }));

        // Build by_string: group by institution_type
        const typeGroups: Record<string, number> = {};
        for (const u of unis) {
          const type = u.institution_type || "Other";
          typeGroups[type] = (typeGroups[type] || 0) + (byRelation.find(s => s.university_id === (u.id || u.university_id))?.total_users || 0);
        }
        const byString = Object.entries(typeGroups).map(([name, total]) => ({
          name: name === "Public" ? "Public Universities" : name === "Private" ? "Private Colleges" : name,
          total_users: total,
        }));

        return {
          by_relation: byRelation,
          by_string: byString,
        };
      }
    ),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
  });
}

export function useBiUserGrowth(options?: { enabled?: boolean }) {
  return useQuery<UserGrowthRecord[]>({
    queryKey: biQueryKeys.userGrowth,
    enabled: options?.enabled,
    queryFn: async () => {
      // Backend returns { month, users } but chart expects { month, label, count }
      const now = new Date();
      const labelForMonth = (monthStr: string) =>
        new Date(monthStr + "-01").toLocaleString("default", { month: "short" });

      try {
        const raw = await fetchBi<{ month: string; users: number }[]>(
          "/admin/bi/dashboard/users/growth"
        );
        return raw.map((r) => ({
          month: r.month,
          label: labelForMonth(r.month),
          count: r.users,
        }));
      } catch {
        // Fallback: paginate through ALL users for accurate monthly counts
        const allUsers = await fetchAllPages<any>("/users");
        const growth: UserGrowthRecord[] = [];
        for (let i = 5; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
          const monthStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
          const label = labelForMonth(monthStr);
          const count = allUsers.filter((u: any) => {
            const created = u.created_at || u.registration_date;
            if (!created) return false;
            return created.substring(0, 7) === monthStr;
          }).length;
          growth.push({ month: monthStr, label, count });
        }
        return growth;
      }
    },
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
  });
}

export function useBiRevenue(options?: { enabled?: boolean }) {
  return useQuery<RevenueAnalytics>({
    queryKey: biQueryKeys.revenue,
    enabled: options?.enabled,
    queryFn: async () => {
      // 1. Fetch user stats to get accurate premium users
      let livePremiumUsers = 0;
      let liveTotalStudents = 0;
      try {
        const statsRes = await userApi.getStats();
        const statsData = statsRes?.data || statsRes;
        if (statsData) {
          livePremiumUsers = statsData.premium || 0;
          liveTotalStudents = statsData.byRole?.student || statsData.total || 0;
        }
      } catch {}

      // 2. Fetch BI revenue or fallback
      let revData: RevenueAnalytics;
      try {
        revData = await fetchBi<RevenueAnalytics>("/admin/bi/dashboard/revenue");
      } catch {
        const res = await fetchApi<any>("/plans");
        const plans = res?.data || (Array.isArray(res) ? res : []);
        revData = {
          current_mrr: 0,
          lifetime_revenue: 0,
          pending_revenue: 0,
          daily_revenue: [],
          weekly_revenue: [],
          monthly_revenue: [],
          total_students: 0,
          free_users: 0,
          premium_users: 0,
          active_premium_subscribers: 0,
          paying_subscribers: 0,
          conversion_rate: 0,
          avg_subscription_price: 0,
          projected_next_month: 0,
          revenue_by_plan: Array.isArray(plans) ? plans.map((p: any) => ({
            plan_name: p.name || p.plan_name || "Plan",
            count: p.subscribers_count || p.count || 0,
            total: (p.price || 0) * (p.subscribers_count || 0),
          })) : [],
        };
      }

      if (livePremiumUsers > 0) {
        const total = liveTotalStudents || revData.total_students || 1;
        revData = {
          ...revData,
          premium_users: livePremiumUsers,
          total_students: liveTotalStudents || revData.total_students,
          free_users: Math.max(0, total - livePremiumUsers),
          conversion_rate: Number(((livePremiumUsers / total) * 100).toFixed(1)),
        };
      }

      // ── 3. Reconcile: fix backend calculation gaps ──────────────
      // Save original backend values so we can flag which fields
      // were recalculated on the dashboard cards.
      const origMrr = revData.current_mrr;
      const origPending = revData.pending_revenue;
      const origProjection = revData.projected_next_month;

      let calculatedMrr = revData.current_mrr;

      // Only estimate MRR when backend returned 0 but we KNOW there
      // are premium users (active_premium_subscribers is often 0 due
      // to a backend column mismatch — the deployed controller may
      // reference a column that doesn't exist in the schema, causing
      // the WHERE clause to filter out all rows silently).
      // Fall back to premium_users and revenue_by_plan as signals.
      const hasPayers =
        revData.active_premium_subscribers > 0 ||
        revData.premium_users > 0 ||
        (revData.revenue_by_plan?.length ?? 0) > 0;

      if (calculatedMrr === 0 && hasPayers) {
        // Strategy 1: Use the most recent non-zero month from monthly_revenue
        // (backend returns this from approved payments — if any month has
        // revenue, that's our best real data point).
        if (revData.monthly_revenue?.length) {
          const nonZeroMonths = revData.monthly_revenue.filter(
            (m) => m.revenue > 0
          );
          if (nonZeroMonths.length) {
            calculatedMrr =
              nonZeroMonths[nonZeroMonths.length - 1].revenue;
          }
        }

        // Strategy 2: Sum plan totals for non-Free plans from
        // revenue_by_plan. This equals `SUM(subscription_plans.price)`
        // for active subscriptions — the same query the backend uses
        // for current_mrr, but without the `expires_at > now()` filter
        // that breaks when the column name doesn't match the schema.
        // For Premium plan: total=600, count=3 → derived MRR = 600.
        if (
          calculatedMrr === 0 &&
          revData.revenue_by_plan?.length
        ) {
          const nonFreeTotal = revData.revenue_by_plan
            .filter((p) => p.plan_name !== 'Free')
            .reduce((sum, p) => sum + (p.total || 0), 0);
          if (nonFreeTotal > 0) {
            calculatedMrr = nonFreeTotal;
          }
        }

        // Strategy 3: Estimate from lifetime_revenue / 6 (assume average
        // subscription lifespan of 6 months for users with payments).
        if (
          calculatedMrr === 0 &&
          revData.lifetime_revenue > 0
        ) {
          calculatedMrr = Math.round(revData.lifetime_revenue / 6);
        }
      }

      // Fix projected_next_month: if backend returned 0 or
      // unrealistically low compared to estimated MRR, derive from MRR.
      let calculatedProjection = revData.projected_next_month;
      if (
        calculatedMrr > 0 &&
        (calculatedProjection === 0 ||
          calculatedProjection < calculatedMrr * 0.5)
      ) {
        // Simple projection: current MRR plus 10% growth
        calculatedProjection = Math.round(calculatedMrr * 1.1);
      }

      // Sync pending_revenue: if pending >= lifetime, it means ALL
      // payments are pending (backend query may be catching approved
      // payments too due to a column-name mismatch).
      // Estimate pending from revenue_by_plan: pending = (premium_subs
      // - active_subs) * avg_price. Use revenue_by_plan counts rather
      // than premium_users (which counts user records with is_premium,
      // many of whom may have expired subscriptions).
      let calculatedPendingRev = revData.pending_revenue;
      if (
        calculatedPendingRev > 0 &&
        revData.lifetime_revenue > 0 &&
        calculatedPendingRev >= revData.lifetime_revenue
      ) {
        const premiumSubCount = (revData.revenue_by_plan || [])
          .filter((p: any) => p.plan_name !== 'Free')
          .reduce((sum: number, p: any) => sum + (p.count || 0), 0);
        const subscriberBase = Math.max(
          premiumSubCount - (revData.active_premium_subscribers || 0),
          0
        );
        const avgPrice =
          revData.avg_subscription_price > 0
            ? revData.avg_subscription_price
            : 200; // fallback ETB 200/plan
        const uncollectedEstimate =
          subscriberBase > 0
            ? subscriberBase * avgPrice
            : calculatedPendingRev;

        // Cap at lifetime + pending so we don't overestimate
        calculatedPendingRev = Math.min(
          uncollectedEstimate,
          revData.lifetime_revenue + revData.pending_revenue
        );
      }

      // Determine which fields were recalculated vs backend original
      const mrrReconciled = origMrr !== calculatedMrr;
      const pendingReconciled = origPending !== calculatedPendingRev;
      const projectionReconciled = origProjection !== calculatedProjection;

      revData = {
        ...revData,
        current_mrr: calculatedMrr,
        projected_next_month: calculatedProjection,
        pending_revenue: calculatedPendingRev,
      };

      // Attach reconciliation metadata so the dashboard can show badges
      (revData as any).__reconciled = {
        current_mrr: mrrReconciled,
        pending_revenue: pendingReconciled,
        projected_next_month: projectionReconciled,
      };

      return revData;
    },
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
  });
}

export function useBiMarketing(options?: { enabled?: boolean }) {
  return useQuery<MarketingSource[]>({
    queryKey: biQueryKeys.marketing,
    enabled: options?.enabled,
    queryFn: () => fetchBiOrFallback<MarketingSource[]>(
      "/admin/bi/dashboard/marketing",
      async () => []
    ),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
  });
}

export function useBiUserDirectory(
  filters: Record<string, any> = {},
  page = 1,
  perPage = 20,
  options?: { enabled?: boolean }
) {
  const params = new URLSearchParams();
  params.append("page", page.toString());
  params.append("per_page", perPage.toString());
  Object.entries(filters).forEach(([k, v]) => {
    if (v) params.append(k, v.toString());
  });
  const qs = params.toString();

  return useQuery<PaginatedUserDirectory>({
    queryKey: biQueryKeys.userDirectory(qs),
    // The dashboard fires this only when the Directory tab is open.
    enabled: options?.enabled,
    queryFn: () => fetchBiOrFallback<PaginatedUserDirectory>(
      `/admin/bi/dashboard/users/directory?${qs}`,
      async () => {
        // Fallback: fetch real users from the API
        const res = await fetchApi<any>(`/users?${qs}`);
        const data = res?.data || (Array.isArray(res) ? res : []);
        const meta = res?.meta || res?.pagination || {};
        return {
          data: Array.isArray(data)
            ? data.map((u: any) => normalizeDirectoryItem(u))
            : [],
          meta: {
            current_page: meta.current_page || page,
            per_page: meta.per_page || perPage,
            total: meta.total || data.length || 0,
            last_page: meta.last_page || 1,
          },
        };
      }
    ),
    // Normalize data from BOTH the BI endpoint and the fallback path.
    // The backend BI endpoint may return DepartmentObject values when
    // Eloquent resolves the belongsTo relationship — without this select,
    // those objects would bypass normalization and reach React as-is.
    select: (raw: PaginatedUserDirectory): PaginatedUserDirectory => ({
      data: Array.isArray(raw?.data) ? raw.data.map((u) => normalizeDirectoryItem(u)) : [],
      meta: raw.meta || { current_page: 1, per_page: 20, total: 0, last_page: 1 },
    }),
    staleTime: 60 * 1000,
    gcTime: 5 * 60 * 1000,
    retry: 1,
  });
}

export function useBiAllMetrics() {
  return useQuery<BiAllMetrics>({
    queryKey: biQueryKeys.all,
    queryFn: () => fetchBi<BiAllMetrics>("/admin/bi/dashboard/all"),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    // Merge partial API response with full defaults so missing sub-objects
    // (e.g. revenue, user_distribution) never leave destructured vars undefined.
    select: (raw: any): BiAllMetrics => {
      // Handle potential double-wrapping: { data: { summary: {...} } }
      const data = raw?.data || raw;
      if (process.env.NODE_ENV === "development" && data && !data.summary) {
        console.warn("[BI Dashboard] select: response missing 'summary' field", {
          rawKeys: raw ? Object.keys(raw) : null,
          dataKeys: data ? Object.keys(data) : null,
          raw,
        });
      }
      return {
        summary: { ...EMPTY_SUMMARY, ...data?.summary },
        top_exams: data?.top_exams ?? [],
        top_categories: data?.top_categories ?? [],
        top_departments: data?.top_departments ?? [],
        user_distribution: { ...EMPTY_USER_DISTRIBUTION, ...data?.user_distribution },
        university_statistics: {
          by_relation: data?.university_statistics?.by_relation ?? [],
          by_string: data?.university_statistics?.by_string ?? [],
        },
        revenue: { ...EMPTY_REVENUE, ...data?.revenue },
        marketing: data?.marketing ?? [],
      };
    },
  });
}

// ─── Dashboard Hook with Individual-API Fallback ────────
// Tries the combined /all endpoint first (fast path, 1 request).
// If it fails, falls back to 8 individual endpoints in parallel.
// Per-section loading states let the dashboard render progressively.

export interface BiDashboardSectionLoading {
  summary: boolean;
  topExams: boolean;
  topCategories: boolean;
  topDepartments: boolean;
  userDistribution: boolean;
  userGrowth: boolean;
  universityStats: boolean;
  revenue: boolean;
  marketing: boolean;
}

export interface BiDashboardResult {
  data: BiAllMetrics | undefined;
  isLoading: boolean;
  isFetching: boolean;
  error: Error | null;
  refetch: () => void;
  isRefetching: boolean;
  dataUpdatedAt: number;
  /** Whether individual endpoints are being used (combined /all failed) */
  isUsingFallback: boolean;
  /** Per-section loading states — undefined when combined endpoint succeeds */
  sectionLoading: BiDashboardSectionLoading | undefined;
  /**
   * Tracks which revenue fields were recalculated by the frontend
   * because the backend returned inconsistent values. The dashboard
   * uses this to show a small badge on affected KPI cards.
   */
  reconciledFields: RevenueReconciledFields;
}

function assembleFromIndividual(parts: {
  summary: BiSummary | undefined;
  topExams: TopExam[] | undefined;
  topCategories: TopCategory[] | undefined;
  topDepartments: DepartmentStat[] | undefined;
  userDistribution: UserDistribution | undefined;
  userGrowth: UserGrowthRecord[] | undefined;
  universityStats: { by_relation: UniversityStat[]; by_string: { name: string; total_users: number }[] } | undefined;
  revenue: RevenueAnalytics | undefined;
  marketing: MarketingSource[] | undefined;
}): BiAllMetrics {
  const revenue = { ...EMPTY_REVENUE, ...parts.revenue };
  const summary = { ...EMPTY_SUMMARY, ...parts.summary };

  // Sync summary revenue fields from detailed revenue analytics so KPI
  // cards (which read from summary) stay consistent with the Revenue tab.
  // Note: we always use `||` (never `??`) so that when the revenue hook
  // falls back to empty data (returning 0 for all fields), we gracefully
  // fall through to summary's value from the working BI summary endpoint.
  const syncedSummary: BiSummary = {
    ...summary,
    // Use revenue analytics as source of truth for all monetary fields
    total_revenue: revenue.lifetime_revenue || summary.total_revenue,
    pending_revenue: revenue.pending_revenue || summary.pending_revenue,
    // Keep premium counts aligned between summary and revenue
    premium_users: revenue.premium_users || summary.premium_users,
    active_subscriptions:
      revenue.active_premium_subscribers || summary.active_subscriptions,
    premium_conversion_rate:
      revenue.conversion_rate || summary.premium_conversion_rate,
  };

  return {
    summary: syncedSummary,
    top_exams: parts.topExams ?? [],
    top_categories: parts.topCategories ?? [],
    top_departments: parts.topDepartments ?? [],
    user_distribution: {
      ...EMPTY_USER_DISTRIBUTION,
      ...parts.userDistribution,
      user_growth: parts.userGrowth ?? parts.userDistribution?.user_growth ?? EMPTY_USER_GROWTH,
    },
    university_statistics: {
      by_relation: parts.universityStats?.by_relation ?? [],
      by_string: parts.universityStats?.by_string ?? [],
    },
    revenue,
    marketing: parts.marketing ?? [],
  };
}

export function useBiDashboardWithFallback(): BiDashboardResult {
  // ── Strategy: try the combined /all endpoint first ────────────
  // If it succeeds: 1 request total, no individual queries needed.
  // If it fails: fall back to 8 individual section queries in
  // parallel (which themselves have internal fallback logic via
  // fetchBiOrFallback). This reduces the common-case request count
  // from always-8 to just-1.
  //
  // The combined endpoint is enabled by default. The individual
  // section hooks receive `enabled: false` until the combined
  // endpoint actually fails, preventing them from firing at all
  // during the fast path.
  const combined = useQuery<BiAllMetrics>({
    queryKey: biQueryKeys.all,
    queryFn: () => fetchBi<BiAllMetrics>("/admin/bi/dashboard/all"),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    // No retry: if the combined endpoint fails, the 8 individual section
    // queries below take over immediately. Retrying here would add a dead
    // 1s backoff before the fallback could start.
    retry: 0,
    select: (raw: any): BiAllMetrics => {
      const data = raw?.data || raw;
      return {
        summary: { ...EMPTY_SUMMARY, ...data?.summary },
        top_exams: data?.top_exams ?? [],
        top_categories: data?.top_categories ?? [],
        top_departments: data?.top_departments ?? [],
        user_distribution: { ...EMPTY_USER_DISTRIBUTION, ...data?.user_distribution },
        university_statistics: {
          by_relation: data?.university_statistics?.by_relation ?? [],
          by_string: data?.university_statistics?.by_string ?? [],
        },
        revenue: { ...EMPTY_REVENUE, ...data?.revenue },
        marketing: data?.marketing ?? [],
      };
    },
  });

  // Only fire individual queries if the combined endpoint failed
  const combinedFailed = combined.isError && !combined.isLoading && !combined.isFetching;
  const isUsingFallback = combined.isSuccess ? false : combinedFailed;

  // ── Fallback: individual endpoints (8 parallel queries) ──
  // These are ENABLED only when the combined endpoint has failed.
  // While combined is loading, they stay disabled.
  // Each hook has its own internal fallback (fetchBiOrFallback).
  const summaryQ = useBiSummary({ enabled: isUsingFallback });
  const topExamsQ = useBiTopExams({ enabled: isUsingFallback });
  const topCategoriesQ = useBiTopCategories({ enabled: isUsingFallback });
  const topDepartmentsQ = useBiTopDepartments({ enabled: isUsingFallback });
  const userDistQ = useBiUserDistribution({ enabled: isUsingFallback });
  const userGrowthQ = useBiUserGrowth({ enabled: isUsingFallback });
  const uniStatsQ = useBiUniversityStats({ enabled: isUsingFallback });
  const revenueQ = useBiRevenue({ enabled: isUsingFallback });
  const marketingQ = useBiMarketing({ enabled: isUsingFallback });

  const sectionLoading: BiDashboardSectionLoading = {
    summary: summaryQ.isLoading,
    topExams: topExamsQ.isLoading,
    topCategories: topCategoriesQ.isLoading,
    topDepartments: topDepartmentsQ.isLoading,
    userDistribution: userDistQ.isLoading,
    userGrowth: userGrowthQ.isLoading,
    universityStats: uniStatsQ.isLoading,
    revenue: revenueQ.isLoading,
    marketing: marketingQ.isLoading,
  };

  // Loading: combined is loading, OR (combined failed AND fallbacks are loading)
  const isLoading = combined.isLoading || (isUsingFallback && (
    summaryQ.isLoading || topExamsQ.isLoading || topCategoriesQ.isLoading ||
    topDepartmentsQ.isLoading || userDistQ.isLoading || userGrowthQ.isLoading ||
    uniStatsQ.isLoading || revenueQ.isLoading || marketingQ.isLoading
  ));

  // Merge dedicated growth data into user_distribution
  const userDistWithGrowth: UserDistribution | undefined = userDistQ.data || userGrowthQ.data
    ? {
        ...EMPTY_USER_DISTRIBUTION,
        ...userDistQ.data,
        user_growth: userGrowthQ.data ?? userDistQ.data?.user_growth ?? EMPTY_USER_GROWTH,
      }
    : undefined;

  // Assemble fallback data from individual query results
  const fallbackData = isUsingFallback
    ? assembleFromIndividual({
        summary: summaryQ.data,
        topExams: topExamsQ.data,
        topCategories: topCategoriesQ.data,
        topDepartments: topDepartmentsQ.data,
        userDistribution: userDistWithGrowth,
        userGrowth: userGrowthQ.data,
        universityStats: uniStatsQ.data,
        revenue: revenueQ.data,
        marketing: marketingQ.data,
      })
    : undefined;

  // Refetch: retry combined endpoint. If fallback is active, also
  // refresh individual fallback queries so they don't serve stale data
  // while the combined endpoint is being re-attempted.
  const refetchAll = () => {
    combined.refetch();
    if (isUsingFallback) {
      summaryQ.refetch();
      topExamsQ.refetch();
      topCategoriesQ.refetch();
      topDepartmentsQ.refetch();
      userDistQ.refetch();
      userGrowthQ.refetch();
      uniStatsQ.refetch();
      revenueQ.refetch();
      marketingQ.refetch();
    }
  };

  // Determine the most recent update timestamp
  const dataUpdatedAt = isUsingFallback
    ? Math.max(
        summaryQ.dataUpdatedAt, topExamsQ.dataUpdatedAt, topCategoriesQ.dataUpdatedAt,
        topDepartmentsQ.dataUpdatedAt, userDistQ.dataUpdatedAt, userGrowthQ.dataUpdatedAt,
        uniStatsQ.dataUpdatedAt, revenueQ.dataUpdatedAt, marketingQ.dataUpdatedAt,
      )
    : combined.dataUpdatedAt;

  // Extract reconciliation metadata from the revenue query result
  const revenueRaw = revenueQ.data as any;
  const reconciledFields: RevenueReconciledFields = revenueRaw?.__reconciled ?? {
    current_mrr: false,
    pending_revenue: false,
    projected_next_month: false,
  };

  return {
    data: combined.data ?? fallbackData,
    isLoading,
    isFetching: combined.isFetching || (isUsingFallback && (
      summaryQ.isFetching || topExamsQ.isFetching || topCategoriesQ.isFetching ||
      topDepartmentsQ.isFetching || userDistQ.isFetching || userGrowthQ.isFetching ||
      uniStatsQ.isFetching || revenueQ.isFetching || marketingQ.isFetching
    )),
    error: combined.isError && !isUsingFallback
      ? combined.error
      : isUsingFallback
        ? (summaryQ.error ?? topExamsQ.error ?? topCategoriesQ.error ??
           topDepartmentsQ.error ?? userDistQ.error ?? userGrowthQ.error ??
           uniStatsQ.error ?? revenueQ.error ?? marketingQ.error)
        : null,
    refetch: refetchAll,
    isRefetching: combined.isRefetching || (isUsingFallback && (
      summaryQ.isFetching || topExamsQ.isFetching || topCategoriesQ.isFetching ||
      topDepartmentsQ.isFetching || userDistQ.isFetching || userGrowthQ.isFetching ||
      uniStatsQ.isFetching || revenueQ.isFetching || marketingQ.isFetching
    )),
    dataUpdatedAt,
    isUsingFallback,
    sectionLoading: isUsingFallback ? sectionLoading : undefined,
    reconciledFields,
  };
}
