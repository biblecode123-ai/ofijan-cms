// Custom hook for the exams page that combines multiple API calls
// This demonstrates how to use React Query for complex data fetching scenarios

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetcher, postFetcher, putFetcher, deleteFetcher } from "@/lib/fetcher";

export function useExamsPageData() {
  const queryClient = useQueryClient();

  // Fetch all exams (no pagination)
  const examsQuery = useQuery({
    queryKey: ["exams", "all"],
    queryFn: () => fetcher<any[]>(["exams", "all"]),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch categories
  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => fetcher<any[]>(["categories"]),
    staleTime: 15 * 60 * 1000, // 15 minutes (categories rarely change)
  });

  // Fetch exam statistics
  const examStatsQuery = useQuery({
    queryKey: ["exams", "statistics"],
    queryFn: () => fetcher<any>(["exams", "statistics"]),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch exam attempts for all exams (parallel fetching)
  const examAttemptsQuery = useQuery({
    queryKey: ["exam-attempts"],
    queryFn: async () => {
      if (!examsQuery.data) return {};
      
      const attemptsMap: Record<number, number> = {};
      
      // Fetch attempts for each exam in parallel
      const attemptsPromises = examsQuery.data.map(async (exam: any) => {
        try {
          const attempts = await fetcher<any[]>(["exam-attempts", "exam", exam.id.toString()]);
          return { examId: exam.id, count: Array.isArray(attempts) ? attempts.length : 0 };
        } catch (err) {
          console.error(`Failed to fetch attempts for exam ${exam.id}:`, err);
          return { examId: exam.id, count: 0 };
        }
      });

      const results = await Promise.all(attemptsPromises);
      
      results.forEach(({ examId, count }) => {
        attemptsMap[examId] = count;
      });

      return attemptsMap;
    },
    enabled: !!examsQuery.data, // Only run when exams data is available
    staleTime: 1 * 60 * 1000, // 1 minute (attempts change frequently)
  });

  // Combined loading state
  const isLoading = examsQuery.isLoading || categoriesQuery.isLoading || examStatsQuery.isLoading;

  // Combined error state
  const error = examsQuery.error || categoriesQuery.error || examStatsQuery.error;

  // Mutations
  const createExam = useMutation({
    mutationFn: (data: any) => postFetcher<any>(["exams"], data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exams"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["exams", "statistics"] });
    },
  });

  const updateExam = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => 
      putFetcher<any>(["exams", id.toString()], data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["exams", variables.id] });
      queryClient.invalidateQueries({ queryKey: ["exams"] });
    },
  });

  const deleteExam = useMutation({
    mutationFn: (id: number) => deleteFetcher<any>(["exams", id.toString()]),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exams"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["exams", "statistics"] });
    },
  });

  return {
    // Data
    exams: examsQuery.data || [],
    categories: categoriesQuery.data || [],
    examStats: examStatsQuery.data,
    examAttempts: examAttemptsQuery.data || {},
    
    // States
    isLoading,
    error,
    
    // Mutations
    createExam: createExam.mutate,
    updateExam: updateExam.mutate,
    deleteExam: deleteExam.mutate,
    
    // Mutation states
    isCreating: createExam.isPending,
    isUpdating: updateExam.isPending,
    isDeleting: deleteExam.isPending,
    
    // Refetch
    refetch: () => {
      examsQuery.refetch();
      categoriesQuery.refetch();
      examStatsQuery.refetch();
      examAttemptsQuery.refetch();
    },
  };
}
