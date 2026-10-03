// ============ PAYMENT & SUBSCRIPTION WORKFLOW API ============
// Aligned with the real Laravel V1 backend at /api/v1/
// Backend controllers: V1\Payment\PaymentController (student + admin actions)
//                     V1\Subscription\PlanController (plan listing)
//                     V1\Payment\PaymentAccountController (payment accounts)

import { fetchApi } from "./api";
import type { Plan } from "./api";

// ─── Types (aligned with backend V1 response shape) ──────

export type { Plan };

export interface PaymentAccount {
  id: number;
  name: string;
  account_number: string;
  account_holder_name?: string;
  bank_name?: string;
  account_type?: string;
  qr_code?: string | null;
  instructions?: string | null;
  is_active?: boolean;
  sort_order?: number;
}

export interface PaymentInstruction {
  plan: {
    id: number;
    name: string;
    price: number;
    currency: string;
    duration_days: number;
    description?: string | null;
  };
  payment_accounts: PaymentAccount[];
  instructions: Record<string, string>;
}

export interface StudentPayment {
  id: number;
  status: "pending" | "approved" | "rejected" | "re_upload_requested";
  status_label: string;
  amount: number;
  plan_name: string;
  payment_method?: string | null;
  transaction_id?: string | null;
  payment_date?: string | null;
  submitted_at?: string | null;
  admin_note?: string | null;
  rejection_reason_label?: string | null;
  screenshot_url?: string | null;
  premium_until?: string | null;
  plan?: Plan;
  paymentAccount?: PaymentAccount;
}

export interface AdminPaymentDetail {
  student: {
    id: number;
    name: string;
    email: string;
    department?: string | null;
  };
  plan: {
    id: number;
    name: string;
    price: number;
    duration_days: number;
    currency: string;
  };
  payment: {
    id: number;
    status: string;
    status_label: string;
    amount: number;
    payment_method?: string | null;
    transaction_id?: string | null;
    payment_date?: string | null;
    submitted_at?: string | null;
    receipt_uploaded_at?: string | null;
    notes?: string | null;
    admin_note?: string | null;
    rejection_reason?: string | null;
    rejection_reason_label?: string | null;
    payment_account?: {
      id: number;
      name: string;
      account_number: string;
      bank_name?: string;
    } | null;
  };
  receipt: {
    screenshot_url?: string | null;
    previous_screenshot_url?: string | null;
  };
  admin_action?: {
    admin_id: number;
    admin_name: string;
    approved_at?: string | null;
  } | null;
  audit_log: AuditLogEntry[];
  rejection_reasons: Record<string, string>;
}

export interface AuditLogEntry {
  event: string;
  event_label: string;
  actor_name: string;
  actor_type: string;
  old_status?: string | null;
  new_status?: string | null;
  notes?: string | null;
  timestamp?: string | null;
}

export interface PaymentStats {
  summary: {
    pending_payments: number;
    approved_payments: number;
    rejected_payments: number;
    re_upload_requested: number;
    monthly_revenue: number;
    yearly_revenue: number;
    total_revenue: number;
    approval_rate: number;
    currency: string;
  };
  by_month: Array<{
    month: string;
    year: number;
    revenue: number;
    approved_count: number;
  }>;
  payment_method_distribution: Array<{
    payment_method: string;
    count: number;
  }>;
  popular_plans: Array<{
    id: number;
    name: string;
    subscriptions_count: number;
  }>;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta?: {
    pagination: {
      current_page: number;
      per_page: number;
      total: number;
      total_pages: number;
    };
  };
  current_page?: number;
  last_page?: number;
  total?: number;
}

// ─── Constants ────────────────────────────────────────────

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending: "Pending Verification",
  approved: "Approved",
  rejected: "Rejected",
  re_upload_requested: "Re-upload Requested",
};

export const PAYMENT_STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  approved: "bg-blue-50 text-blue-700 border-blue-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
  re_upload_requested: "bg-orange-50 text-orange-700 border-orange-200",
};

export const REJECTION_REASONS = [
  { value: "fake_receipt", label: "Fake / Altered Receipt" },
  { value: "incorrect_amount", label: "Incorrect Amount" },
  { value: "duplicate_transaction", label: "Duplicate Transaction" },
  { value: "payment_not_found", label: "Payment Not Found" },
  { value: "other", label: "Other" },
];

export const PAYMENT_METHODS = [
  "Telebirr",
  "CBE Birr",
  "Bank Transfer",
  "Other",
];

// ─── Student-Facing API Functions ─────────────────────────

/** 
 * GET /api/v1/plans — List all active plans (free + paid) 
 */
export const getSubscriptionPlans = () =>
  fetchApi<Plan[]>("/plans");

/**
 * GET /api/v1/plans/{planId}/payment-instructions
 * Returns plan details + payment accounts for Phase 2
 */
export const getPaymentInstructions = (planId: number) =>
  fetchApi<PaymentInstruction>(`/plans/${planId}/payment-instructions`);

/**
 * POST /api/v1/payments/submit-proof
 * Submit payment proof with screenshot (uses FormData)
 */
export const submitPaymentProof = (formData: FormData) =>
  fetchApi<{ payment: StudentPayment }>("/payments/submit-proof", {
    method: "POST",
    body: formData,
  });

/**
 * GET /api/v1/payments/my — Student's payment history
 */
export const getMyPayments = (params?: { page?: number }) => {
  const qs = params?.page ? `?page=${params.page}` : "";
  return fetchApi<PaginatedResponse<StudentPayment>>(`/payments/my${qs}`);
};

/**
 * GET /api/v1/payments/my-pending — Student's latest pending/re_upload_requested payment
 */
export const getMyPendingPayment = () =>
  fetchApi<StudentPayment | null>("/payments/my-pending");

/**
 * POST /api/v1/payments/{id}/re-upload — Student re-uploads receipt (uses FormData)
 */
export const reUploadReceipt = (id: number, formData: FormData) =>
  fetchApi<{ payment: StudentPayment }>(`/payments/${id}/re-upload`, {
    method: "POST",
    body: formData,
  });

// ─── Admin-Facing API Functions ───────────────────────────

/**
 * GET /api/v1/admin/payments — List all payments with optional status filter
 */
export const getAdminPayments = (params?: {
  page?: number;
  status?: string;
}) => {
  const qs = new URLSearchParams();
  if (params?.page) qs.append("page", String(params.page));
  if (params?.status && params.status !== "all") qs.append("status", params.status);
  const query = qs.toString();
  return fetchApi<PaginatedResponse<StudentPayment>>(
    `/admin/payments${query ? `?${query}` : ""}`
  );
};

/**
 * GET /api/v1/admin/payments/{id}/details — Full payment detail with audit log
 */
export const getAdminPaymentDetail = (id: number) =>
  fetchApi<AdminPaymentDetail>(`/admin/payments/${id}/details`);

/**
 * POST /api/v1/admin/payments/{id}/approve — Approve payment & activate premium
 */
export const approvePayment = (id: number) =>
  fetchApi<any>(`/admin/payments/${id}/approve`, { method: "POST" });

/**
 * POST /api/v1/admin/payments/{id}/reject — Reject payment with reason
 */
export const rejectPayment = (
  id: number,
  { admin_note, rejection_reason }: { admin_note: string; rejection_reason?: string }
) =>
  fetchApi<any>(`/admin/payments/${id}/reject`, {
    method: "POST",
    body: JSON.stringify({ admin_note, rejection_reason }),
  });

/**
 * POST /api/v1/admin/payments/{id}/request-re-upload
 * Request a clearer receipt from the student
 */
export const requestReUpload = (id: number, admin_note: string) =>
  fetchApi<any>(`/admin/payments/${id}/request-re-upload`, {
    method: "POST",
    body: JSON.stringify({ admin_note }),
  });

/**
 * Admin: List payment accounts
 */
export const getAdminPaymentAccounts = () =>
  fetchApi<PaymentAccount[]>("/admin/payment-accounts");

/**
 * Admin: Update payment account
 */
export const updatePaymentAccount = (id: number, data: Partial<PaymentAccount>) =>
  fetchApi<PaymentAccount>(`/admin/payment-accounts/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });

/**
 * GET /api/v1/admin/reports — Revenue reports & stats
 */
export const getPaymentReports = () =>
  fetchApi<PaymentStats>("/admin/reports");
