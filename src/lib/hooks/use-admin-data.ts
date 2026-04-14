"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi, userApi, examApi, categoryApi, questionApi, studentActivityLogApi, planApi, topicApi } from "@/lib/api";
import { fetcher } from "./fetcher";

const STALE_TIME = 2 * 60 * 1000;
const CACHE_TIME = 10 * 60 * 1000;

export function useAdminDashboard() {
  return useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: () => adminApi.getDashboard(),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    refetchOnWindowFocus: false,
  });
}

export function useAdminStats() {
  return useQuery({
    queryKey: ["admin", "stats"],
    queryFn: () => adminApi.getStats(),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    refetchOnWindowFocus: false,
  });
}

export function useDetailedAnalytics() {
  return useQuery({
    queryKey: ["admin", "detailed-analytics"],
    queryFn: () => adminApi.getDetailedAnalytics(),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    refetchOnWindowFocus: false,
  });
}

export function useRecentActivity(limit: number = 10) {
  return useQuery({
    queryKey: ["admin", "activity", limit],
    queryFn: () => studentActivityLogApi.getRecent(limit),
    staleTime: 60 * 1000,
    gcTime: 5 * 60 * 1000,
  });
}

export function useUsers(limit: number = 100) {
  return useQuery({
    queryKey: ["users", "all", limit],
    queryFn: () => userApi.getAll({ limit }),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
  });
}

export function useUsersNoPagination() {
  return useQuery({
    queryKey: ["users", "all", "no-pagination"],
    queryFn: () => userApi.getAllNoPagination(),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
  });
}

export function useExamsNoPagination() {
  return useQuery({
    queryKey: ["exams", "all", "no-pagination"],
    queryFn: () => examApi.getAllNoPagination(),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ["categories", "all"],
    queryFn: () => categoryApi.getAll(),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}

export function useQuestions() {
  return useQuery({
    queryKey: ["questions", "all"],
    queryFn: () => questionApi.getAll(),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
  });
}

export function useTopics() {
  return useQuery({
    queryKey: ["topics", "all"],
    queryFn: () => topicApi.getAll(),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}

export function useTopicsWithQuestions(minQuestions: number = 3) {
  return useQuery({
    queryKey: ["topics", "with-many-questions", minQuestions],
    queryFn: () => topicApi.getWithManyQuestions(minQuestions),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}

export function useCategoryDistribution() {
  return useQuery({
    queryKey: ["categories", "distribution"],
    queryFn: () => categoryApi.getWithTopicsQuestions(),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}

export function usePayments() {
  return useQuery({
    queryKey: ["admin", "payments"],
    queryFn: () => adminApi.getAllPayments(),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
  });
}

export function useSubscriptions() {
  return useQuery({
    queryKey: ["admin", "subscriptions"],
    queryFn: () => adminApi.getAllSubscriptions(),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
  });
}

export function useRevenue() {
  return useQuery({
    queryKey: ["admin", "revenue"],
    queryFn: () => adminApi.getRevenue(),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
  });
}

export function usePremiumUsers(limit: number = 100) {
  return useQuery({
    queryKey: ["admin", "premium-users", limit],
    queryFn: () => adminApi.getPremiumUsers({ limit }),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
  });
}

export function useSubscriptionPlans() {
  return useQuery({
    queryKey: ["admin", "subscription-plans"],
    queryFn: () => planApi.getAdminAll(),
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  });
}

export function useCreateExamFromTopic() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: {
      topic_id: number;
      exam_title: string;
      total_time: number;
      description?: string;
      exam_type?: string;
    }) => examApi.createFromTopic(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exams"] });
      queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
  });
}
