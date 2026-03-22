import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  examApi, 
  categoryApi, 
  questionApi, 
  userApi, 
  scholarshipApi, 
  dailyQuizApi,
  leaderboardApi,
  adminApi,
  encoderApi,
  type Exam,
  type ExamCategory,
  type Question,
  type User,
  type Scholarship,
  type DailyQuiz,
  type DailyQuizCreatePayload,
  type Leaderboard,
  type DashboardStats
} from "@/lib/api";

// Query keys for caching - used to identify cached data
export const queryKeys = {
  // Auth
  auth: ["auth"] as const,
  currentUser: ["currentUser"] as const,
  
  // Dashboard
  adminDashboard: ["adminDashboard"] as const,
  encoderDashboard: ["encoderDashboard"] as const,
  
  // Exams
  exams: ["exams"] as const,
  exam: (id: number) => ["exam", id] as const,
  examStats: ["examStats"] as const,
  
  // Categories
  categories: ["categories"] as const,
  category: (id: number) => ["category", id] as const,
  
  // Questions
  questions: ["questions"] as const,
  question: (id: number) => ["question", id] as const,
  questionStats: ["questionStats"] as const,
  pendingQuestions: ["pendingQuestions"] as const,
  
  // Users
  users: ["users"] as const,
  user: (id: string) => ["user", id] as const,
  userStats: ["userStats"] as const,
  
  // Scholarships
  scholarships: ["scholarships"] as const,
  scholarship: (id: number) => ["scholarship", id] as const,
  
  // Quizzes
  quizzes: ["quizzes"] as const,
  quiz: (id: number) => ["quiz", id] as const,
  quizStats: ["quizStats"] as const,
  
  // Leaderboard
  leaderboard: ["leaderboard"] as const,
  leaderboardDaily: ["leaderboard", "daily"] as const,
  leaderboardWeekly: ["leaderboard", "weekly"] as const,
  leaderboardMonthly: ["leaderboard", "monthly"] as const,
  leaderboardTop: (limit?: number) => ["leaderboard", "top", limit] as const,
  
  // Topics
  topics: ["topics"] as const,
  topic: (id: number) => ["topic", id] as const,
  
  // Telegram
  telegramCampaigns: ["telegramCampaigns"] as const,
  
  // Blog
  posts: ["posts"] as const,
  post: (id: number) => ["post", id] as const,
  postSlug: (slug: string) => ["post", "slug", slug] as const,
};

// Cache durations in milliseconds
export const cacheDurations = {
  // Short cache for frequently changing data
  short: 60 * 1000, // 1 minute
  
  // Medium cache for moderately changing data
  medium: 5 * 60 * 1000, // 5 minutes
  
  // Long cache for rarely changing data
  long: 15 * 60 * 1000, // 15 minutes
  
  // Very long cache for static data
  veryLong: 30 * 60 * 1000, // 30 minutes
};

// ============ EXAM HOOKS ============

/**
 * Hook to fetch all exams with caching
 * Uses React Query for automatic caching and deduplication
 */
export function useExams(options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.exams,
    queryFn: () => examApi.getAll(),
    staleTime: options?.staleTime ?? cacheDurations.medium,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to fetch a single exam by ID with caching
 */
export function useExam(id: number, options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.exam(id),
    queryFn: () => examApi.getById(id),
    staleTime: options?.staleTime ?? cacheDurations.medium,
    enabled: options?.enabled ?? id > 0,
  });
}

/**
 * Hook to fetch exam statistics with caching
 */
export function useExamStats(options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.examStats,
    queryFn: () => examApi.getStatistics(),
    staleTime: options?.staleTime ?? cacheDurations.long,
    enabled: options?.enabled ?? true,
  });
}

// ============ CATEGORY HOOKS ============

/**
 * Hook to fetch all categories with caching
 */
export function useCategories(options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.categories,
    queryFn: () => categoryApi.getAll(),
    staleTime: options?.staleTime ?? cacheDurations.long,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to fetch a single category by ID with caching
 */
export function useCategory(id: number, options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.category(id),
    queryFn: () => categoryApi.getById(id),
    staleTime: options?.staleTime ?? cacheDurations.long,
    enabled: options?.enabled ?? id > 0,
  });
}

// ============ QUESTION HOOKS ============

/**
 * Hook to fetch all questions with caching
 */
export function useQuestions(options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.questions,
    queryFn: () => questionApi.getAll(),
    staleTime: options?.staleTime ?? cacheDurations.medium,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to fetch a single question by ID with caching
 */
export function useQuestion(id: number, options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.question(id),
    queryFn: () => questionApi.getById(id),
    staleTime: options?.staleTime ?? cacheDurations.medium,
    enabled: options?.enabled ?? id > 0,
  });
}

/**
 * Hook to fetch question statistics with caching
 */
export function useQuestionStats(options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.questionStats,
    queryFn: () => questionApi.getStatistics(),
    staleTime: options?.staleTime ?? cacheDurations.long,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to fetch pending questions with caching
 */
export function usePendingQuestions(options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.pendingQuestions,
    queryFn: () => questionApi.getPending(),
    staleTime: options?.staleTime ?? cacheDurations.short,
    enabled: options?.enabled ?? true,
  });
}

// ============ USER HOOKS ============

/**
 * Hook to fetch all users with caching
 */
export function useUsers(options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.users,
    queryFn: () => userApi.getAll(),
    staleTime: options?.staleTime ?? cacheDurations.medium,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to fetch a single user by ID with caching
 */
export function useUser(id: string, options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.user(id),
    queryFn: () => userApi.getById(id),
    staleTime: options?.staleTime ?? cacheDurations.medium,
    enabled: options?.enabled ?? !!id,
  });
}

// ============ SCHOLARSHIP HOOKS ============

/**
 * Hook to fetch all scholarships with caching
 */
export function useScholarships(options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.scholarships,
    queryFn: () => scholarshipApi.getAll(),
    staleTime: options?.staleTime ?? cacheDurations.medium,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to fetch a single scholarship by ID with caching
 */
export function useScholarship(id: number, options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.scholarship(id),
    queryFn: () => scholarshipApi.getById(id),
    staleTime: options?.staleTime ?? cacheDurations.medium,
    enabled: options?.enabled ?? id > 0,
  });
}

// ============ QUIZ HOOKS ============

/**
 * Hook to fetch all quizzes with caching
 */
export function useQuizzes(options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.quizzes,
    queryFn: () => dailyQuizApi.getAll(),
    staleTime: options?.staleTime ?? cacheDurations.medium,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to fetch a single quiz by ID with caching
 */
export function useQuiz(id: number, options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.quiz(id),
    queryFn: () => dailyQuizApi.getById(id),
    staleTime: options?.staleTime ?? cacheDurations.medium,
    enabled: options?.enabled ?? id > 0,
  });
}

/**
 * Hook to fetch quiz statistics with caching
 */
export function useQuizStats(options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.quizStats,
    queryFn: () => dailyQuizApi.getStatistics(),
    staleTime: options?.staleTime ?? cacheDurations.long,
    enabled: options?.enabled ?? true,
  });
}

// ============ LEADERBOARD HOOKS ============

/**
 * Hook to fetch leaderboard with caching
 */
export function useLeaderboard(options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.leaderboard,
    queryFn: () => leaderboardApi.getAll(),
    staleTime: options?.staleTime ?? cacheDurations.short,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to fetch daily leaderboard with caching
 */
export function useLeaderboardDaily(options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.leaderboardDaily,
    queryFn: () => leaderboardApi.getDaily(),
    staleTime: options?.staleTime ?? cacheDurations.short,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to fetch weekly leaderboard with caching
 */
export function useLeaderboardWeekly(options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.leaderboardWeekly,
    queryFn: () => leaderboardApi.getWeekly(),
    staleTime: options?.staleTime ?? cacheDurations.short,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to fetch monthly leaderboard with caching
 */
export function useLeaderboardMonthly(options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.leaderboardMonthly,
    queryFn: () => leaderboardApi.getMonthly(),
    staleTime: options?.staleTime ?? cacheDurations.short,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to fetch top leaderboard with caching
 */
export function useLeaderboardTop(limit?: number, options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.leaderboardTop(limit),
    queryFn: () => leaderboardApi.getTop(limit),
    staleTime: options?.staleTime ?? cacheDurations.short,
    enabled: options?.enabled ?? true,
  });
}

// ============ DASHBOARD HOOKS ============

/**
 * Hook to fetch admin dashboard data with caching
 * Uses longer cache since dashboard data doesn't change frequently
 */
export function useAdminDashboard(options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.adminDashboard,
    queryFn: () => adminApi.getDashboard(),
    staleTime: options?.staleTime ?? cacheDurations.medium,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to fetch encoder dashboard data with caching
 */
export function useEncoderDashboard(options?: {
  staleTime?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.encoderDashboard,
    queryFn: () => encoderApi.getDashboard(),
    staleTime: options?.staleTime ?? cacheDurations.medium,
    enabled: options?.enabled ?? true,
  });
}

// ============ MUTATION HOOKS WITH CACHE INVALIDATION ============

/**
 * Hook to create an exam with automatic cache invalidation
 */
export function useCreateExam() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: Partial<Exam>) => examApi.create(data),
    onSuccess: () => {
      // Invalidate exams cache to refetch
      queryClient.invalidateQueries({ queryKey: queryKeys.exams });
      queryClient.invalidateQueries({ queryKey: queryKeys.examStats });
    },
  });
}

/**
 * Hook to update an exam with automatic cache invalidation
 */
export function useUpdateExam() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Exam> }) => 
      examApi.update(id, data),
    onSuccess: (_, { id }) => {
      // Invalidate specific exam and list caches
      queryClient.invalidateQueries({ queryKey: queryKeys.exams });
      queryClient.invalidateQueries({ queryKey: queryKeys.exam(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.examStats });
    },
  });
}

/**
 * Hook to delete an exam with automatic cache invalidation
 */
export function useDeleteExam() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (id: number) => examApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.exams });
      queryClient.invalidateQueries({ queryKey: queryKeys.examStats });
    },
  });
}

/**
 * Hook to create a question with automatic cache invalidation
 */
export function useCreateQuestion() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: Partial<Question>) => questionApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.questions });
      queryClient.invalidateQueries({ queryKey: queryKeys.questionStats });
      queryClient.invalidateQueries({ queryKey: queryKeys.pendingQuestions });
    },
  });
}

/**
 * Hook to update a question with automatic cache invalidation
 */
export function useUpdateQuestion() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Question> }) => 
      questionApi.update(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.questions });
      queryClient.invalidateQueries({ queryKey: queryKeys.question(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.questionStats });
      queryClient.invalidateQueries({ queryKey: queryKeys.pendingQuestions });
    },
  });
}

/**
 * Hook to delete a question with automatic cache invalidation
 */
export function useDeleteQuestion() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (id: number) => questionApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.questions });
      queryClient.invalidateQueries({ queryKey: queryKeys.questionStats });
    },
  });
}

/**
 * Hook to approve a question with automatic cache invalidation
 */
export function useApproveQuestion() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (id: number) => questionApi.approve(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.questions });
      queryClient.invalidateQueries({ queryKey: queryKeys.question(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.questionStats });
      queryClient.invalidateQueries({ queryKey: queryKeys.pendingQuestions });
    },
  });
}

/**
 * Hook to reject a question with automatic cache invalidation
 */
export function useRejectQuestion() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (id: number) => questionApi.reject(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.questions });
      queryClient.invalidateQueries({ queryKey: queryKeys.question(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.questionStats });
      queryClient.invalidateQueries({ queryKey: queryKeys.pendingQuestions });
    },
  });
}

/**
 * Hook to create a user with automatic cache invalidation
 */
export function useCreateUser() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: Partial<User> & { password: string }) => userApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.users });
    },
  });
}

/**
 * Hook to update a user with automatic cache invalidation
 */
export function useUpdateUser() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<User> }) => 
      userApi.update(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.users });
      queryClient.invalidateQueries({ queryKey: queryKeys.user(id) });
    },
  });
}

/**
 * Hook to delete a user with automatic cache invalidation
 */
export function useDeleteUser() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (id: string) => userApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.users });
    },
  });
}

/**
 * Hook to create a scholarship with automatic cache invalidation
 */
export function useCreateScholarship() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: Partial<Scholarship>) => scholarshipApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.scholarships });
    },
  });
}

/**
 * Hook to update a scholarship with automatic cache invalidation
 */
export function useUpdateScholarship() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Scholarship> }) => 
      scholarshipApi.update(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.scholarships });
      queryClient.invalidateQueries({ queryKey: queryKeys.scholarship(id) });
    },
  });
}

/**
 * Hook to delete a scholarship with automatic cache invalidation
 */
export function useDeleteScholarship() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (id: number) => scholarshipApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.scholarships });
    },
  });
}

/**
 * Hook to create a quiz with automatic cache invalidation
 */
export function useCreateQuiz() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: DailyQuizCreatePayload) => dailyQuizApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.quizzes });
      queryClient.invalidateQueries({ queryKey: queryKeys.quizStats });
    },
  });
}

/**
 * Hook to update a quiz with automatic cache invalidation
 */
export function useUpdateQuiz() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<DailyQuiz> }) => 
      dailyQuizApi.update(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.quizzes });
      queryClient.invalidateQueries({ queryKey: queryKeys.quiz(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.quizStats });
    },
  });
}

/**
 * Hook to delete a quiz with automatic cache invalidation
 */
export function useDeleteQuiz() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (id: number) => dailyQuizApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.quizzes });
      queryClient.invalidateQueries({ queryKey: queryKeys.quizStats });
    },
  });
}

/**
 * Hook to invalidate dashboard caches (useful after any data change)
 */
export function useInvalidateDashboard() {
  const queryClient = useQueryClient();
  
  return {
    invalidateAdminDashboard: () => 
      queryClient.invalidateQueries({ queryKey: queryKeys.adminDashboard }),
    invalidateEncoderDashboard: () => 
      queryClient.invalidateQueries({ queryKey: queryKeys.encoderDashboard }),
    invalidateAllDashboards: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.adminDashboard });
      queryClient.invalidateQueries({ queryKey: queryKeys.encoderDashboard });
    },
  };
}

/**
 * Hook to invalidate all caches (useful for force refresh)
 */
export function useInvalidateAllCaches() {
  const queryClient = useQueryClient();
  
  return () => queryClient.clear();
}
