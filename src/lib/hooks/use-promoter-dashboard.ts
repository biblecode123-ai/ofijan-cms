"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchApi } from "../api";

// ─── Generic Paginated Response Type ──────────────────
export interface PaginatedResponse<T> {
  data: T[];
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
  meta: {
    current_page: number;
    per_page: number;
    total: number;
    last_page: number;
  };
}

// ─── Types ──────────────────────────────────────────────

export interface PromoterSummary {
  promoter: {
    id: string;
    code: string;
    status: string;
    commission_rate: number | null;
  };
  total_clicks: number;
  total_registrations: number;
  converted_users: number;
  total_revenue: number;
  total_commission: number;
  pending_commission: number;
  registration_trend: { month: string; label: string; count: number }[];
}

export interface ReferralAnalytics {
  total_clicks: number;
  total_visitors: number;
  registered_users: number;
  premium_users: number;
  conversion_rate: number;
  premium_conversion_rate: number;
  click_trend: { month: string; label: string; count: number }[];
  registration_trend: { month: string; label: string; count: number }[];
}

export interface ReferredUser {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  university: string | null;
  university_name: string | null;
  department: string | null;
  registration_date: string;
  subscription_status: "premium" | "free";
  is_active: boolean;
  revenue_generated: number;
  campaign: string | null;
  source: string | null;
}

export interface RevenueAnalytics {
  commission_rate: number;
  generated_revenue: number;
  earned_commission: number;
  pending_payment: number;
  approved_balance: number;
  paid_amount: number;
  monthly_earnings: { month: string; label: string; amount: number }[];
  total_commissions_count: number;
}

export interface CommissionItem {
  id: string;
  type: string;
  amount: number;
  commission_percentage: number | null;
  description: string | null;
  status: string;
  user_name: string | null;
  user_email: string | null;
  created_at: string;
}

export interface PerformanceData {
  total_clicks: number;
  total_registrations: number;
  premium_users: number;
  conversion_rate: number;
  premium_conversion_rate: number;
  revenue_per_user: number;
  total_revenue: number;
  by_source: { source: string; total_users: number; premium_users: number; conversion_rate: number }[];
}

export interface AllMetrics {
  summary: PromoterSummary;
  referrals: ReferralAnalytics;
  revenue: RevenueAnalytics;
  performance: PerformanceData;
}

// ─── Query Keys ─────────────────────────────────────────

export const promoterKeys = {
  all: ["promoter-dashboard"] as const,
  summary: ["promoter-dashboard", "summary"] as const,
  referrals: ["promoter-dashboard", "referrals"] as const,
  users: (filters?: string) => ["promoter-dashboard", "users", filters] as const,
  revenue: ["promoter-dashboard", "revenue"] as const,
  commissions: (filters?: string) => ["promoter-dashboard", "commissions", filters] as const,
  performance: ["promoter-dashboard", "performance"] as const,
};

// ─── Fetcher ────────────────────────────────────────────

async function fetchPromoter<T>(endpoint: string): Promise<T> {
  return fetchApi<T>(endpoint, {}, "semiStatic");
}

// ─── Hooks ──────────────────────────────────────────────

const STALE = 5 * 60 * 1000;

export function usePromoterSummary() {
  return useQuery<PromoterSummary>({
    queryKey: promoterKeys.summary,
    queryFn: () => fetchPromoter<PromoterSummary>("/promoter/dashboard/summary"),
    staleTime: STALE,
  });
}

export function usePromoterReferralAnalytics() {
  return useQuery<ReferralAnalytics>({
    queryKey: promoterKeys.referrals,
    queryFn: () => fetchPromoter<ReferralAnalytics>("/promoter/dashboard/referrals"),
    staleTime: STALE,
  });
}

export function usePromoterUsers(filters: Record<string, any> = {}, page = 1, perPage = 20) {
  const params = new URLSearchParams();
  params.append("page", String(page));
  params.append("per_page", String(perPage));
  Object.entries(filters).forEach(([k, v]) => { if (v) params.append(k, String(v)); });
  const qs = params.toString();

  return useQuery<PaginatedResponse<ReferredUser>>({
    queryKey: promoterKeys.users(qs),
    queryFn: () => fetchPromoter<PaginatedResponse<ReferredUser>>(`/promoter/dashboard/users?${qs}`),
    staleTime: 60 * 1000,
  });
}

export function usePromoterRevenue() {
  return useQuery<RevenueAnalytics>({
    queryKey: promoterKeys.revenue,
    queryFn: () => fetchPromoter<RevenueAnalytics>("/promoter/dashboard/revenue"),
    staleTime: STALE,
  });
}

export function usePromoterCommissions(filters: Record<string, any> = {}, page = 1, perPage = 20) {
  const params = new URLSearchParams();
  params.append("page", String(page));
  params.append("per_page", String(perPage));
  Object.entries(filters).forEach(([k, v]) => { if (v) params.append(k, String(v)); });
  const qs = params.toString();

  return useQuery<PaginatedResponse<CommissionItem>>({
    queryKey: promoterKeys.commissions(qs),
    queryFn: () => fetchPromoter<PaginatedResponse<CommissionItem>>(`/promoter/dashboard/commissions?${qs}`),
    staleTime: 60 * 1000,
  });
}

export function usePromoterPerformance() {
  return useQuery<PerformanceData>({
    queryKey: promoterKeys.performance,
    queryFn: () => fetchPromoter<PerformanceData>("/promoter/dashboard/performance"),
    staleTime: STALE,
  });
}

export function usePromoterAllMetrics() {
  return useQuery<AllMetrics>({
    queryKey: promoterKeys.all,
    queryFn: () => fetchPromoter<AllMetrics>("/promoter/dashboard/all"),
    staleTime: STALE,
  });
}
