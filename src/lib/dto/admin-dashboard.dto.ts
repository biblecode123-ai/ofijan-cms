// Admin Dashboard Data Transfer Objects (DTOs)
// These types ensure consistent data models across all admin pages

import type { User, Exam, ExamCategory } from "../api";

// ============== API Response Wrapper Types ==============

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface ApiError {
  message: string;
  errors?: Record<string, string[]>;
  code?: string;
}

// ============== Dashboard DTOs ==============

export interface AdminDashboardDTO {
  total_users: number;
  total_questions: number;
  total_exams: number;
  total_categories: number;
  active_students: number;
  pending_questions: number;
  total_exam_attempts: number;
  completed_attempts: number;
}

export interface AdminStatsDTO {
  total_users: {
    count: number;
    percentage: number;
    vs_last_month: string;
  };
  total_questions: {
    count: number;
    percentage: number;
    vs_last_month: string;
  };
  active_exams: {
    count: number;
    percentage: number;
    vs_last_month: string;
  };
  scholarships: {
    count: number;
    percentage: number;
    vs_last_month: string;
  };
}

export interface DetailedAnalyticsDTO {
  attempts: {
    daily: number;
    weekly: number;
    monthly: number;
    lifetime: number;
  };
  categories: Array<{
    id: number;
    name: string;
    exam_count: number;
    question_count: number;
    student_engagement: number;
    total_attempts: number;
  }>;
}

export interface ExamStatsDTO {
  total: number;
  active: number;
  byCategory: Array<{ category: string; count: number }>;
}

export interface UserStatsDTO {
  total: number;
  active: number;
  inactive: number;
  byRole: Array<{
    role: string;
    total: number;
    active: number;
    inactive: number;
  }>;
}

// ============== KPI Card DTOs ==============

export interface KPIData {
  title: string;
  value: number;
  previousValue?: number;
  change?: number;
  changeType?: "positive" | "negative" | "neutral";
  icon?: string;
  color?: string;
}

export interface UserKPIData {
  total: number;
  students: number;
  teachers: number;
  encoders: number;
  admins: number;
  active: number;
  inactive: number;
  premium: number;
}

export interface ExamKPIData {
  total: number;
  active: number;
  inactive: number;
  categories: number;
  totalAttempts: number;
}

export interface RevenueKPIData {
  monthly: number;
  yearly: number;
  total: number;
  byMonth: Array<{ month: string; revenue: number }>;
}

// ============== Formatted Display DTOs ==============

export interface DisplayUser {
  id: string;
  name: string;
  email: string;
  role: "admin" | "encoder" | "teacher" | "student";
  isActive: boolean;
  isPremium: boolean;
  premiumExpiresAt?: string;
  subscriptionPlanId?: number;
  createdAt: string;
  formattedRole: string;
  statusBadge: "success" | "secondary" | "warning" | "destructive";
}

export interface DisplayExam {
  id: number;
  title: string;
  description?: string;
  categoryId: number;
  categoryName: string;
  totalTime: number;
  isActive: boolean;
  totalQuestions: number;
  totalAttempts: number;
  createdAt: string;
  statusBadge: "success" | "secondary";
}

export interface DisplayCategory {
  id: number;
  name: string;
  slug?: string;
  description?: string;
  isActive: boolean;
  examCount: number;
  questionCount: number;
  createdAt: string;
}

// ============== Activity & Notification DTOs ==============

export interface ActivityLogDTO {
  id: number;
  userId?: number;
  userName?: string;
  activityType: string;
  description?: string;
  createdAt: string;
  formattedTime: string;
}

export interface NotificationDTO {
  id: number;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
  isRead: boolean;
  createdAt: string;
}

// ============== Chart Data DTOs ==============

export interface ChartDataPoint {
  name: string;
  value: number;
  color?: string;
}

export interface TimeSeriesDataPoint {
  date: string;
  value: number;
  label?: string;
}

export interface UserGrowthDataPoint {
  month: string;
  newRegistrations: number;
  activeUsers: number;
}

export interface CategoryDistributionDataPoint {
  category: string;
  exams: number;
  questions: number;
  engagement: number;
}

// ============== Loading & Error States ==============

export interface LoadingState {
  isLoading: boolean;
  isRetrying: boolean;
  retryCount: number;
}

export interface ErrorState {
  hasError: boolean;
  message: string;
  code?: string;
  canRetry: boolean;
}

export interface EmptyState {
  isEmpty: boolean;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

// ============== Factory Functions for DTOs ==============

export function mapToDisplayUser(user: User): DisplayUser {
  const roleLabels: Record<string, string> = {
    admin: "Admin",
    encoder: "Encoder",
    teacher: "Teacher",
    student: "Student",
  };

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.is_active,
    isPremium: user.is_premium,
    premiumExpiresAt: user.premium_expires_at,
    subscriptionPlanId: user.subscription_plan_id,
    createdAt: user.created_at,
    formattedRole: roleLabels[user.role] || user.role,
    statusBadge: user.is_active ? "success" : "secondary",
  };
}

export function mapToDisplayExam(exam: Exam, categoryName?: string): DisplayExam {
  return {
    id: exam.id,
    title: exam.exam_title,
    description: exam.description,
    categoryId: exam.category_id,
    categoryName: categoryName || "Uncategorized",
    totalTime: exam.total_time,
    isActive: exam.is_active,
    totalQuestions: exam.total_questions || 0,
    totalAttempts: 0,
    createdAt: exam.created_at,
    statusBadge: exam.is_active ? "success" : "secondary",
  };
}

export function mapToDisplayCategory(category: ExamCategory): DisplayCategory {
  return {
    id: category.id,
    name: category.name || category.category_name || "Unnamed",
    slug: category.slug,
    description: category.description,
    isActive: category.is_active ?? true,
    examCount: 0,
    questionCount: 0,
    createdAt: category.created_at,
  };
}

export function calculateChange(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

export function formatNumber(num: number): string {
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1) + "M";
  }
  if (num >= 1000) {
    return (num / 1000).toFixed(1) + "K";
  }
  return num.toLocaleString();
}

export function formatCurrency(amount: number, currency: string = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatPercentage(value: number): string {
  return `${value > 0 ? "+" : ""}${value}%`;
}

export function formatTimeAgo(dateString: string): string {
  if (!dateString) return "Unknown";
  
  const date = new Date(dateString);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} mins ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} days ago`;
  return date.toLocaleDateString();
}