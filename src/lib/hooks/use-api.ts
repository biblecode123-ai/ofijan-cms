// Custom React Query hooks for common API calls
// These hooks provide caching, deduplication, and automatic revalidation

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetcher, postFetcher, putFetcher, deleteFetcher } from "@/lib/fetcher";

// ============================================
// EXAM HOOKS
// ============================================

/**
 * Hook to fetch all exams (no pagination)
 */
export function useExams() {
  return useQuery({
    queryKey: ["exams", "all"],
    queryFn: () => fetcher<any[]>(["exams", "all"]),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

/**
 * Hook to fetch exams with pagination
 */
export function usePaginatedExams(page = 1, limit = 10) {
  return useQuery({
    queryKey: ["exams", "paginated", page, limit],
    queryFn: () => fetcher<any>(["exams", `?page=${page}&limit=${limit}`]),
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
}

/**
 * Hook to fetch a single exam by ID
 */
export function useExam(id: number) {
  return useQuery({
    queryKey: ["exams", id],
    queryFn: () => fetcher<any>(["exams", id.toString()]),
    enabled: !!id,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

/**
 * Hook to fetch exam statistics
 */
export function useExamStatistics() {
  return useQuery({
    queryKey: ["exams", "statistics"],
    queryFn: () => fetcher<any>(["exams", "statistics"]),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

// ============================================
// EXAM ATTEMPTS HOOKS
// ============================================

/**
 * Hook to fetch all exam attempts
 */
export function useExamAttempts() {
  return useQuery({
    queryKey: ["exam-attempts"],
    queryFn: () => fetcher<any[]>(["exam-attempts"]),
    staleTime: 1 * 60 * 1000, // 1 minute (attempts change frequently)
  });
}

/**
 * Hook to fetch attempts for a specific exam
 */
export function useExamAttemptsByExam(examId: number) {
  return useQuery({
    queryKey: ["exam-attempts", "exam", examId],
    queryFn: () => fetcher<any[]>(["exam-attempts", "exam", examId.toString()]),
    enabled: !!examId,
    staleTime: 1 * 60 * 1000, // 1 minute
  });
}

// ============================================
// CATEGORY HOOKS
// ============================================

/**
 * Hook to fetch all categories
 */
export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: () => fetcher<any[]>(["categories"]),
    staleTime: 15 * 60 * 1000, // 15 minutes (categories rarely change)
  });
}

// ============================================
// USER HOOKS
// ============================================

/**
 * Hook to fetch all users (no pagination)
 */
export function useUsers() {
  return useQuery({
    queryKey: ["users", "all"],
    queryFn: () => fetcher<any[]>(["users", "all"]),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

/**
 * Hook to fetch premium users
 */
export function usePremiumUsers(limit = 100) {
  return useQuery({
    queryKey: ["users", "premium", limit],
    queryFn: () => fetcher<any[]>(["admin", "premium-users", `?limit=${limit}`]),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

// ============================================
// TOPIC HOOKS
// ============================================

/**
 * Hook to fetch topics with counts
 */
export function useTopicsWithCounts() {
  return useQuery({
    queryKey: ["exams", "topics-with-counts"],
    queryFn: () => fetcher<any>(["exams", "topics-with-counts"]),
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

// ============================================
// DASHBOARD HOOKS
// ============================================

/**
 * Hook to fetch dashboard data
 */
export function useDashboardData() {
  return useQuery({
    queryKey: ["dashboard"],
    queryFn: () => fetcher<any>(["admin", "dashboard"]),
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
}

/**
 * Hook to fetch detailed analytics
 */
export function useDetailedAnalytics() {
  return useQuery({
    queryKey: ["analytics", "detailed"],
    queryFn: () => fetcher<any>(["admin", "detailed-analytics"]),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

// ============================================
// MUTATION HOOKS
// ============================================

/**
 * Hook to create a new exam
 */
export function useCreateExam() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: any) => postFetcher<any>(["exams"], data),
    onSuccess: () => {
      // Invalidate and refetch exams queries
      queryClient.invalidateQueries({ queryKey: ["exams"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

/**
 * Hook to update an exam
 */
export function useUpdateExam() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => 
      putFetcher<any>(["exams", id.toString()], data),
    onSuccess: (_, variables) => {
      // Invalidate specific exam and exams list
      queryClient.invalidateQueries({ queryKey: ["exams", variables.id] });
      queryClient.invalidateQueries({ queryKey: ["exams"] });
    },
  });
}

/**
 * Hook to delete an exam
 */
export function useDeleteExam() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (id: number) => deleteFetcher<any>(["exams", id.toString()]),
    onSuccess: () => {
      // Invalidate exams queries
      queryClient.invalidateQueries({ queryKey: ["exams"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

/**
 * Hook to create a new category
 */
export function useCreateCategory() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: any) => postFetcher<any>(["categories"], data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
  });
}

/**
 * Hook to update a category
 */
export function useUpdateCategory() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => 
      putFetcher<any>(["categories", id.toString()], data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["categories", variables.id] });
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
  });
}

/**
 * Hook to delete a category
 */
export function useDeleteCategory() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (id: number) => deleteFetcher<any>(["categories", id.toString()]),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
  });
}
