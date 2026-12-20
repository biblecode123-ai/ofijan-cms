"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  RotateCcw,
  User,
  CreditCard,
  Receipt,
  Crown,
  ExternalLink,
  Loader2,
  AlertTriangle,
  History,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { safeRender } from "@/lib/utils/safe-render";
import {
  getAdminPaymentDetail,
  approvePayment,
  rejectPayment,
  requestReUpload,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_COLORS,
  REJECTION_REASONS,
  type AdminPaymentDetail,
} from "@/lib/payment-api";

export default function AdminPaymentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params.id);
  const [detail, setDetail] = useState<AdminPaymentDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [adminNotes, setAdminNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("fake_receipt");
  const [reUploadReason, setReUploadReason] = useState("");
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [showReUploadForm, setShowReUploadForm] = useState(false);
  const [showApproveConfirm, setShowApproveConfirm] = useState(false);
  const [imgError, setImgError] = useState(false);
  // Set when the backend errors on POST /admin/payments/{id}/approve — the
  // payment stays PENDING, so we surface an inline notice + retry instead of
  // only a toast (the admin may not realize the approval never happened).
  const [approveError, setApproveError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setIsLoading(true);
    getAdminPaymentDetail(id)
      .then((data) => {
        setDetail(data);
        setImgError(false);
      })
      .catch((err) => {
        toast.error(err.message || "Failed to load payment request");
      })
      .finally(() => setIsLoading(false));
  }, [id]);

  const handleApprove = async () => {
    setActionLoading("approve");
    setApproveError(null);
    try {
      await approvePayment(id);
      toast.success("Payment approved! Premium activated.");
      setShowApproveConfirm(false);
      setAdminNotes("");
      // Reload detail
      const updated = await getAdminPaymentDetail(id);
      setDetail(updated);
    } catch (err: any) {
      // The backend errored — the approval did NOT go through, so the payment
      // is still pending. Close the confirm panel and show the inline banner
      // (with the real backend reason) so the admin can retry without losing
      // their place or mistakenly assuming the payment was approved.
      const message = err?.message || "Failed to approve payment";
      setApproveError(message);
      setShowApproveConfirm(false);
      toast.error(message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async () => {
    setActionLoading("reject");
    try {
      await rejectPayment(id, { admin_note: adminNotes, rejection_reason: rejectionReason });
      toast.success("Payment request rejected.");
      setShowRejectForm(false);
      setAdminNotes("");
      const updated = await getAdminPaymentDetail(id);
      setDetail(updated);
    } catch (err: any) {
      toast.error(err.message || "Failed to reject payment");
    } finally {
      setActionLoading(null);
    }
  };

  const handleReUpload = async () => {
    setActionLoading("re_upload");
    try {
      await requestReUpload(id, reUploadReason);
      toast.success("Student notified to re-upload receipt.");
      setShowReUploadForm(false);
      setReUploadReason("");
      const updated = await getAdminPaymentDetail(id);
      setDetail(updated);
    } catch (err: any) {
      toast.error(err.message || "Failed to request re-upload");
    } finally {
      setActionLoading(null);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="max-w-4xl mx-auto flex flex-col items-center justify-center h-96 gap-4">
        <AlertTriangle className="h-12 w-12 text-[#D6D3D1]" />
        <p className="text-census-ink font-bold text-lg">Payment request not found</p>
        <Button variant="outline" onClick={() => router.push("/admin/payments")}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Payments
        </Button>
      </div>
    );
  }

  const { student, plan, payment, receipt, admin_action, audit_log, rejection_reasons } = detail;
  const receiptRawUrl =
    receipt?.screenshot_url ||
    (receipt as any)?.receipt_url ||
    (detail as any)?.receipt_url ||
    (payment as any)?.receipt_url ||
    null;
  const isChapa = payment.payment_method?.toLowerCase() === "chapa";
  const BACKEND_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || "https://2019api.ofijan.com")
    .replace(/\/api\/?$/, "")
    .replace(/\/$/, "");
  const receiptUrl = receiptRawUrl
    ? receiptRawUrl.startsWith("http")
      ? receiptRawUrl
      : `${BACKEND_ORIGIN}${receiptRawUrl.startsWith("/") ? "" : "/"}${receiptRawUrl}`
    : null;
  const canAct = (payment.status === "pending" || payment.status === "re_upload_requested") && !isChapa;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-10">
      {/* Back Button + Header */}
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push("/admin/payments")}
          className="text-[#78716C] hover:text-[#44403C] -ml-2"
        >
          <ArrowLeft className="h-4 w-4 mr-1.5" /> Back to Payments
        </Button>
        <Badge variant="outline" className={cn("text-xs font-bold px-3 py-1", PAYMENT_STATUS_COLORS[payment.status])}>
          {PAYMENT_STATUS_LABELS[payment.status]}
        </Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column — Student & Payment Info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Student Information */}
          <Card className="border-stone-200 shadow-sm">
            <CardHeader className="pb-3 border-b border-stone-200/70">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-census-ink">
                <User className="h-5 w-5 text-[#594fb6]" /> Student Information
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-widest">Name</p>
                  <p className="text-sm font-semibold text-census-ink">{student?.name || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-widest">Email</p>
                  <p className="text-sm text-[#44403C]">{student?.email || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-widest">Department</p>
                  <p className="text-sm text-[#44403C]">{safeRender(student?.department) || "—"}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Payment Information */}
          <Card className="border-stone-200 shadow-sm">
            <CardHeader className="pb-3 border-b border-stone-200/70">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-census-ink">
                <CreditCard className="h-5 w-5 text-[#594fb6]" /> Payment Information
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div>
                  <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-widest">Plan</p>
                  <p className="text-sm font-semibold text-census-ink">{plan?.name || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-widest">Amount</p>
                  <p className="text-lg font-extrabold text-census-ink">
                    {new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB", minimumFractionDigits: 0 }).format(payment.amount)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-widest">Duration</p>
                  <p className="text-sm text-[#44403C]">{plan?.duration_days || "—"} days</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-widest">Payment Method</p>
                  <p className="text-sm font-medium text-[#44403C]">{payment.payment_method || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-widest">Transaction ID</p>
                  <p className="text-sm font-mono font-bold text-census-ink">{payment.transaction_id || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-widest">Payment Date</p>
                  <p className="text-sm text-[#44403C]">{payment.payment_date || "—"}</p>
                </div>
              </div>
              {payment.notes && (
                <div className="p-3 bg-stone-100/60 rounded-lg border border-stone-200/70">
                  <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-widest mb-1">Student Notes</p>
                  <p className="text-sm text-[#44403C]">{payment.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Receipt Viewer */}
          <Card className="border-stone-200 shadow-sm">
            <CardHeader className="pb-3 border-b border-stone-200/70">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-census-ink">
                <Receipt className="h-5 w-5 text-[#594fb6]" /> Payment Receipt
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              {receiptUrl && !imgError ? (
                <div className="space-y-2">
                  <div className="bg-stone-100/60 rounded-xl border border-stone-200 overflow-hidden max-w-lg mx-auto">
                    <img
                      src={receiptUrl}
                      alt="Payment Receipt"
                      className="w-full h-auto object-contain"
                      onError={() => setImgError(true)}
                    />
                  </div>
                  <div className="flex justify-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs"
                      onClick={() => window.open(receiptUrl!, "_blank")}
                    >
                      <ExternalLink className="h-3.5 w-3.5 mr-1.5" /> View Full Image
                    </Button>
                  </div>
                </div>
              ) : receiptUrl && imgError ? (
                <div className="p-8 text-center text-[#A8A29E] bg-stone-100/60 rounded-xl space-y-2">
                  <Receipt className="h-12 w-12 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">Receipt image could not be loaded</p>
                  <Button variant="outline" size="sm" className="text-xs" onClick={() => window.open(receiptUrl!, "_blank")}>
                    <ExternalLink className="h-3.5 w-3.5 mr-1.5" /> Open Image URL
                  </Button>
                </div>
              ) : (
                <div className="p-8 text-center text-[#A8A29E] bg-stone-100/60 rounded-xl">
                  <Receipt className="h-12 w-12 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No receipt uploaded</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Audit Log */}
          {audit_log && audit_log.length > 0 && (
            <Card className="border-stone-200 shadow-sm">
              <CardHeader className="pb-3 border-b border-stone-200/70">
                <CardTitle className="flex items-center gap-2 text-base font-bold text-census-ink">
                  <History className="h-5 w-5 text-[#594fb6]" /> Audit Trail
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="space-y-3">
                  {audit_log.map((log, idx) => (
                    <div key={idx} className="flex items-start gap-3 text-sm">
                      <div className="h-2 w-2 rounded-full bg-[#594fb6]/30 mt-1.5 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-census-ink">{log.event_label}</p>
                        <p className="text-xs text-[#78716C]">
                          by {log.actor_name} · {log.timestamp || ""}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column — Review Actions */}
        <div className="space-y-6">
          <Card className="border-stone-200 shadow-sm sticky top-4">
            <CardHeader className="pb-3 border-b border-stone-200/70">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-census-ink">
                <CheckCircle2 className="h-5 w-5 text-[#594fb6]" /> Review Actions
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              {/* Backend-error fallback: approve failed — payment is still pending */}
              {approveError && (
                <div className="space-y-3 p-4 bg-amber-50 rounded-xl border border-amber-200">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-amber-900">Approval failed — payment still pending</p>
                      <p className="text-xs text-amber-700 mt-1 leading-relaxed">
                        The backend returned an error while approving this payment, so it was
                        <span className="font-semibold"> not approved</span> and remains pending. You can retry
                        now, or come back later once the backend is fixed.
                      </p>
                      <p className="text-[11px] font-mono text-amber-800 mt-2 break-words bg-amber-100/60 rounded-lg px-2.5 py-1.5">
                        {approveError}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      className="flex-1 bg-amber-600 hover:bg-amber-700 text-white font-bold h-10 rounded-lg"
                      onClick={handleApprove}
                      disabled={actionLoading === "approve"}
                    >
                      {actionLoading === "approve" ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : (
                        <RotateCcw className="h-4 w-4 mr-2" />
                      )}
                      Retry Approval
                    </Button>
                    <Button
                      variant="ghost"
                      className="h-10 rounded-lg"
                      onClick={() => setApproveError(null)}
                    >
                      Dismiss
                    </Button>
                  </div>
                </div>
              )}

              {!canAct && !isChapa && (
                <div className="p-4 bg-stone-100/60 rounded-xl text-center">
                  <p className="text-sm text-[#78716C]">
                    This request was already reviewed.
                  </p>
                  {payment.admin_note && (
                    <div className="mt-2 p-2 bg-white rounded-lg border border-stone-200 text-xs text-left">
                      <p className="font-bold text-[#44403C] mb-1">Admin Notes:</p>
                      <p className="text-[#78716C]">{payment.admin_note}</p>
                    </div>
                  )}
                </div>
              )}
              {isChapa && (
                <div className="p-4 bg-blue-50 rounded-xl border border-blue-200 text-center">
                  <p className="text-sm font-bold text-blue-900">Automatic Verification</p>
                  <p className="text-xs text-blue-700 mt-1">
                    This is a Chapa payment and is verified automatically. Manual approval is not required.
                  </p>
                </div>
              )}

              {/* Action Buttons */}
              {canAct && !isChapa && !showApproveConfirm && !showRejectForm && !showReUploadForm && (
                <div className="space-y-3">
                  <Button
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-11 rounded-xl"
                    onClick={() => setShowApproveConfirm(true)}
                  >
                    <CheckCircle2 className="h-4 w-4 mr-2" /> Approve Payment
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full border-red-200 text-red-700 hover:bg-red-50 font-bold h-11 rounded-xl"
                    onClick={() => { setShowRejectForm(true); }}
                  >
                    <XCircle className="h-4 w-4 mr-2" /> Reject Payment
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full border-orange-200 text-orange-700 hover:bg-orange-50 font-bold h-11 rounded-xl"
                    onClick={() => { setShowReUploadForm(true); }}
                  >
                    <RotateCcw className="h-4 w-4 mr-2" /> Request Re-upload
                  </Button>
                </div>
              )}

              {/* Approve Confirmation */}
              {showApproveConfirm && (
                <div className="space-y-3 p-4 bg-emerald-50 rounded-xl border border-emerald-200">
                  <p className="text-sm font-bold text-emerald-900">Confirm Approval</p>
                  <p className="text-xs text-emerald-700">
                    This will activate premium for {plan?.duration_days || 30} days (until{" "}
                    {new Date(Date.now() + (plan?.duration_days || 30) * 86400000).toLocaleDateString()}).
                  </p>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-[#44403C]">Admin Notes (optional)</Label>
                    <Textarea
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Add any notes about this approval..."
                      className="h-20 text-sm rounded-lg border-stone-200"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-10 rounded-lg"
                      onClick={handleApprove}
                      disabled={actionLoading === "approve"}
                    >
                      {actionLoading === "approve" ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 mr-2" />
                      )}
                      Confirm Approve
                    </Button>
                    <Button
                      variant="ghost"
                      className="h-10 rounded-lg"
                      onClick={() => setShowApproveConfirm(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {/* Reject Form */}
              {showRejectForm && (
                <div className="space-y-3 p-4 bg-red-50 rounded-xl border border-red-200">
                  <p className="text-sm font-bold text-red-900">Reject Payment</p>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-[#44403C]">Rejection Reason</Label>
                    <select
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      className="w-full h-10 rounded-lg border border-stone-200 text-sm px-3 bg-white"
                    >
                      {REJECTION_REASONS.map((r) => (
                        <option key={r.value} value={r.value}>{r.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-[#44403C]">Admin Comment</Label>
                    <Textarea
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Explain why this payment is being rejected..."
                      className="h-20 text-sm rounded-lg border-stone-200"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold h-10 rounded-lg"
                      onClick={handleReject}
                      disabled={actionLoading === "reject"}
                    >
                      {actionLoading === "reject" ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : (
                        <XCircle className="h-4 w-4 mr-2" />
                      )}
                      Confirm Reject
                    </Button>
                    <Button
                      variant="ghost"
                      className="h-10 rounded-lg"
                      onClick={() => setShowRejectForm(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {/* Re-upload Request Form */}
              {showReUploadForm && (
                <div className="space-y-3 p-4 bg-orange-50 rounded-xl border border-orange-200">
                  <p className="text-sm font-bold text-orange-900">Request Re-upload</p>
                  <p className="text-xs text-orange-700">
                    Ask the student to upload a clearer receipt.
                  </p>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-[#44403C]">Reason for re-upload</Label>
                    <Textarea
                      value={reUploadReason}
                      onChange={(e) => setReUploadReason(e.target.value)}
                      placeholder="e.g. Receipt is blurry, please upload a clearer image..."
                      className="h-24 text-sm rounded-lg border-stone-200"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      className="flex-1 bg-orange-600 hover:bg-orange-700 text-white font-bold h-10 rounded-lg"
                      onClick={handleReUpload}
                      disabled={actionLoading === "re_upload" || !reUploadReason.trim()}
                    >
                      {actionLoading === "re_upload" ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : (
                        <RotateCcw className="h-4 w-4 mr-2" />
                      )}
                      Request Re-upload
                    </Button>
                    <Button
                      variant="ghost"
                      className="h-10 rounded-lg"
                      onClick={() => setShowReUploadForm(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {/* Request Info */}
              <div className="pt-2 border-t border-stone-200/70 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[#A8A29E]">Request ID</span>
                  <span className="font-mono font-bold text-census-ink">#{payment.id}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-[#A8A29E]">Submitted</span>
                  <span className="text-[#44403C]">{payment.submitted_at || ""}</span>
                </div>
                {admin_action && (
                  <>
                    <div className="flex justify-between text-xs">
                      <span className="text-[#A8A29E]">Reviewed</span>
                      <span className="text-[#44403C]">{admin_action.approved_at || ""}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-[#A8A29E]">Reviewer</span>
                      <span className="text-[#44403C]">{admin_action.admin_name}</span>
                    </div>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
