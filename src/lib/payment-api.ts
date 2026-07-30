// ============ PAYMENT & SUBSCRIPTION WORKFLOW API ============
// Seperate file because api.ts exceeds the 20K token limit.
// All endpoints assume the Laravel PaymentRequestController.

import { fetchApi } from "./api";

// ─── Types ────────────────────────────────────────────────

export interface SubscriptionPlan {
  id: number;
  name: string;
  slug: string;
  price: number;
  currency: string;
  duration_days: number;
  description: string | null;
  features: string[] | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PaymentRequestUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  is_premium?: boolean;
  premium_expires_at?: string | null;
  department?: { id: number; name: string } | null;
  university?: { id: number; name_en: string } | null;
}

export interface PaymentRequestReviewer {
  id: string;
  name: string;
}

export interface PaymentAuditLog {
  id: number;
  payment_request_id: number;
  actor_id: string;
  actor?: PaymentRequestReviewer;
  event: string;
  payload: Record<string, any> | null;
  ip_address: string | null;
  created_at: string;
}

export interface PaymentRequest {
  id: number;
  user_id: string;
  subscription_plan_id: number;
  reviewed_by: string | null;
  subscription_id: number | null;
  payment_method: string;
  transaction_id: string;
  receipt_path: string;
  receipt_url?: string | null;
  amount: number;
  currency: string;
  payment_date: string;
  status: PaymentRequestStatus;
  admin_notes: string | null;
  rejection_reason: string | null;
  reviewed_at: string | null;
  re_upload_reason: string | null;
  new_receipt_path: string | null;
  new_receipt_url?: string | null;
  re_uploaded_at: string | null;
  premium_activated_at: string | null;
  premium_start_date: string | null;
  premium_expiry_date: string | null;
  student_notes: string | null;
  created_at: string;
  updated_at: string;

  // Relations (loaded via with)
  user?: PaymentRequestUser;
  subscriptionPlan?: SubscriptionPlan;
  reviewer?: PaymentRequestReviewer;
  auditLogs?: PaymentAuditLog[];
}

export type PaymentRequestStatus =
  | "draft"
  | "pending"
  | "approved"
  | "rejected"
  | "re_upload_requested"
  | "premium_activated";

export interface PaymentRequestStats {
  pending: number;
  approved_today: number;
  rejected: number;
  re_upload: number;
  approved_total: number;
  premium_activated: number;
  total_revenue: number;
}

// ─── Constants ────────────────────────────────────────────

export const PAYMENT_STATUS_LABELS: Record<PaymentRequestStatus, string> = {
  draft: "Draft",
  pending: "Pending Verification",
  approved: "Approved",
  rejected: "Rejected",
  re_upload_requested: "Re-upload Requested",
  premium_activated: "Premium Activated",
};

export const PAYMENT_STATUS_COLORS: Record<PaymentRequestStatus, string> = {
  draft: "bg-slate-100 text-slate-700",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  approved: "bg-blue-50 text-blue-700 border-blue-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
  re_upload_requested: "bg-orange-50 text-orange-700 border-orange-200",
  premium_activated: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

export const REJECTION_REASONS = [
  { value: "fake_receipt", label: "Fake / Altered Receipt" },
  { value: "incorrect_amount", label: "Incorrect Amount" },
  { value: "duplicate", label: "Duplicate Transaction" },
  { value: "payment_not_found", label: "Payment Not Found" },
  { value: "other", label: "Other" },
];

export const PAYMENT_METHODS = [
  "Telebirr",
  "CBE Birr",
  "Bank Transfer",
  "Other",
];

// ─── API Functions ────────────────────────────────────────

/** Fetch subscription plans (student list view) */
export const getSubscriptionPlans = () =>
  fetchApi<SubscriptionPlan[]>("/subscription-plans");

/** Student: submit a new payment request with receipt */
export const createPaymentRequest = (formData: FormData) =>
  fetchApi<PaymentRequest>("/payment-requests", {
    method: "POST",
    body: formData,
  });

/** Student: list my payment requests */
export const getMyPaymentRequests = (params?: { page?: number; per_page?: number }) => {
  const qs = new URLSearchParams();
  if (params?.page) qs.append("page", String(params.page));
  if (params?.per_page) qs.append("per_page", String(params.per_page));
  const query = qs.toString();
  return fetchApi<{ data: PaymentRequest[]; current_page: number; last_page: number; total: number }>(
    `/payment-requests${query ? `?${query}` : ""}`
  );
};

/** Student: view a specific payment request */
export const getMyPaymentRequest = (id: number) =>
  fetchApi<PaymentRequest>(`/payment-requests/${id}`);

/** Student: re-upload a receipt after admin requested it */
export const reUploadReceipt = (id: number, formData: FormData) =>
  fetchApi<PaymentRequest>(`/payment-requests/${id}/re-upload`, {
    method: "POST",
    body: formData,
  });

/** Admin: list all payment requests with filters */
export const getAdminPaymentRequests = (params?: {
  page?: number;
  per_page?: number;
  status?: PaymentRequestStatus | "all";
  q?: string;
  sort_by?: string;
  sort_order?: string;
}) => {
  const qs = new URLSearchParams();
  if (params?.page) qs.append("page", String(params.page));
  if (params?.per_page) qs.append("per_page", String(params.per_page));
  if (params?.status && params.status !== "all") qs.append("status", params.status);
  if (params?.q) qs.append("q", params.q);
  if (params?.sort_by) qs.append("sort_by", params.sort_by);
  if (params?.sort_order) qs.append("sort_order", params.sort_order);
  const query = qs.toString();
  return fetchApi<{ data: PaymentRequest[]; current_page: number; last_page: number; total: number }>(
    `/admin/payment-requests${query ? `?${query}` : ""}`
  );
};

/** Admin: get payment request stats */
export const getAdminPaymentStats = () =>
  fetchApi<PaymentRequestStats>("/admin/payment-requests/stats");

/** Admin: view a single payment request with full details */
export const getAdminPaymentRequest = (id: number) =>
  fetchApi<PaymentRequest>(`/admin/payment-requests/${id}`);

/** Admin: approve a payment request (activates premium) */
export const approvePaymentRequest = (id: number, adminNotes?: string) =>
  fetchApi<PaymentRequest>(`/admin/payment-requests/${id}/approve`, {
    method: "POST",
    body: JSON.stringify({ admin_notes: adminNotes || "" }),
  });

/** Admin: reject a payment request */
export const rejectPaymentRequest = (
  id: number,
  rejectionReason: string,
  adminNotes?: string
) =>
  fetchApi<PaymentRequest>(`/admin/payment-requests/${id}/reject`, {
    method: "POST",
    body: JSON.stringify({
      rejection_reason: rejectionReason,
      admin_notes: adminNotes || "",
    }),
  });

/** Admin: request receipt re-upload from student */
export const requestReUpload = (id: number, reason: string) =>
  fetchApi<PaymentRequest>(`/admin/payment-requests/${id}/re-upload-request`, {
    method: "POST",
    body: JSON.stringify({ re_upload_reason: reason }),
  });
