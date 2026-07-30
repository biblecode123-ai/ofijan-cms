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
  Clock,
  Crown,
  Download,
  ExternalLink,
  Loader2,
  AlertTriangle,
  History,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { safeRender } from "@/lib/utils/safe-render";
import {
  getAdminPaymentRequest,
  approvePaymentRequest,
  rejectPaymentRequest,
  requestReUpload,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_COLORS,
  REJECTION_REASONS,
  type PaymentRequest,
} from "@/lib/payment-api";

export default function AdminPaymentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params.id);
  const [req, setReq] = useState<PaymentRequest | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [adminNotes, setAdminNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("fake_receipt");
  const [reUploadReason, setReUploadReason] = useState("");
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [showReUploadForm, setShowReUploadForm] = useState(false);
  const [showApproveConfirm, setShowApproveConfirm] = useState(false);

  useEffect(() => {
    if (!id) return;
    setIsLoading(true);
    getAdminPaymentRequest(id)
      .then((data) => {
        setReq(data);
      })
      .catch((err) => {
        toast.error(err.message || "Failed to load payment request");
      })
      .finally(() => setIsLoading(false));
  }, [id]);

  const handleApprove = async () => {
    setActionLoading("approve");
    try {
      const result = await approvePaymentRequest(id, adminNotes);
      setReq(result);
      toast.success("Payment approved! Premium activated.");
      setShowApproveConfirm(false);
      setAdminNotes("");
    } catch (err: any) {
      toast.error(err.message || "Failed to approve payment");
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async () => {
    setActionLoading("reject");
    try {
      const result = await rejectPaymentRequest(id, rejectionReason, adminNotes);
      setReq(result);
      toast.success("Payment request rejected.");
      setShowRejectForm(false);
    } catch (err: any) {
      toast.error(err.message || "Failed to reject payment");
    } finally {
      setActionLoading(null);
    }
  };

  const handleReUpload = async () => {
    setActionLoading("re_upload");
    try {
      const result = await requestReUpload(id, reUploadReason);
      setReq(result);
      toast.success("Student notified to re-upload receipt.");
      setShowReUploadForm(false);
      setReUploadReason("");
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

  if (!req) {
    return (
      <div className="max-w-4xl mx-auto flex flex-col items-center justify-center h-96 gap-4">
        <AlertTriangle className="h-12 w-12 text-slate-300" />
        <p className="text-slate-900 font-bold text-lg">Payment request not found</p>
        <Button variant="outline" onClick={() => router.push("/admin/payments")}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Payments
        </Button>
      </div>
    );
  }

  const canAct = req.status === "pending";

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-10">
      {/* Back Button + Header */}
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push("/admin/payments")}
          className="text-slate-500 hover:text-slate-700 -ml-2"
        >
          <ArrowLeft className="h-4 w-4 mr-1.5" /> Back to Payments
        </Button>
        <Badge variant="outline" className={cn("text-xs font-bold px-3 py-1", PAYMENT_STATUS_COLORS[req.status])}>
          {PAYMENT_STATUS_LABELS[req.status]}
        </Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column — Student & Subscription Info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Student Information */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="pb-3 border-b border-slate-100">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
                <User className="h-5 w-5 text-[#594fb6]" /> Student Information
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Name</p>
                  <p className="text-sm font-semibold text-slate-900">{req.user?.name || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Email</p>
                  <p className="text-sm text-slate-700">{req.user?.email || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Department</p>
                  <p className="text-sm text-slate-700">{safeRender(req.user?.department?.name) || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Premium Status</p>
                  <p className="text-sm">
                    {req.user?.is_premium ? (
                      <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200">
                        <Crown className="h-3 w-3 mr-1" /> Active
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-slate-500">Free</Badge>
                    )}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Payment Information */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="pb-3 border-b border-slate-100">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
                <CreditCard className="h-5 w-5 text-[#594fb6]" /> Payment Information
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Plan</p>
                  <p className="text-sm font-semibold text-slate-900">{req.subscriptionPlan?.name || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Amount</p>
                  <p className="text-lg font-extrabold text-slate-900">
                    {new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB", minimumFractionDigits: 0 }).format(req.amount)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Duration</p>
                  <p className="text-sm text-slate-700">{req.subscriptionPlan?.duration_days || "—"} days</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Payment Method</p>
                  <p className="text-sm font-medium text-slate-700">{req.payment_method}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Transaction ID</p>
                  <p className="text-sm font-mono font-bold text-slate-900">{req.transaction_id}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Payment Date</p>
                  <p className="text-sm text-slate-700">
                    {req.payment_date ? new Date(req.payment_date).toLocaleDateString() : "—"}
                  </p>
                </div>
              </div>
              {req.student_notes && (
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Student Notes</p>
                  <p className="text-sm text-slate-700">{req.student_notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Receipt Viewer */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="pb-3 border-b border-slate-100">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Receipt className="h-5 w-5 text-[#594fb6]" /> Payment Receipt
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              {req.receipt_url ? (
                <div className="space-y-2">
                  <div className="bg-slate-50 rounded-xl border border-slate-200 overflow-hidden max-w-lg mx-auto">
                    <img
                      src={req.receipt_url}
                      alt="Payment Receipt"
                      className="w-full h-auto object-contain"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = "none";
                        (e.target as HTMLImageElement).nextElementSibling?.classList.remove("hidden");
                      }}
                    />
                    <div className="hidden p-8 text-center text-slate-400">
                      <Receipt className="h-12 w-12 mx-auto mb-2 opacity-30" />
                      <p className="text-sm">Receipt image could not be loaded</p>
                    </div>
                  </div>
                  <div className="flex justify-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs"
                      onClick={() => window.open(req.receipt_url!, "_blank")}
                    >
                      <ExternalLink className="h-3.5 w-3.5 mr-1.5" /> View Full Image
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs"
                      onClick={() => {
                        const link = document.createElement("a");
                        link.href = req.receipt_url!;
                        link.download = `receipt-${req.id}.jpg`;
                        link.click();
                      }}
                    >
                      <Download className="h-3.5 w-3.5 mr-1.5" /> Download
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center text-slate-400 bg-slate-50 rounded-xl">
                  <Receipt className="h-12 w-12 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No receipt uploaded</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Audit Log */}
          {req.auditLogs && req.auditLogs.length > 0 && (
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="pb-3 border-b border-slate-100">
                <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <History className="h-5 w-5 text-[#594fb6]" /> Audit Trail
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="space-y-3">
                  {req.auditLogs.map((log) => (
                    <div key={log.id} className="flex items-start gap-3 text-sm">
                      <div className="h-2 w-2 rounded-full bg-[#594fb6]/30 mt-1.5 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-slate-900">
                          {log.event.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                        </p>
                        <p className="text-xs text-slate-500">
                          by {log.actor?.name || "System"} · {new Date(log.created_at).toLocaleString()}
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
          <Card className="border-slate-200 shadow-sm sticky top-4">
            <CardHeader className="pb-3 border-b border-slate-100">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
                <CheckCircle2 className="h-5 w-5 text-[#594fb6]" /> Review Actions
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              {!canAct && (
                <div className="p-4 bg-slate-50 rounded-xl text-center">
                  <p className="text-sm text-slate-500">
                    This request was already reviewed.
                  </p>
                  {req.admin_notes && (
                    <div className="mt-2 p-2 bg-white rounded-lg border border-slate-200 text-xs text-left">
                      <p className="font-bold text-slate-700 mb-1">Admin Notes:</p>
                      <p className="text-slate-500">{req.admin_notes}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Approve */}
              {canAct && !showApproveConfirm && !showRejectForm && !showReUploadForm && (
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
                    onClick={() => { setShowRejectForm(true); setShowApproveConfirm(false); }}
                  >
                    <XCircle className="h-4 w-4 mr-2" /> Reject Payment
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full border-orange-200 text-orange-700 hover:bg-orange-50 font-bold h-11 rounded-xl"
                    onClick={() => { setShowReUploadForm(true); setShowApproveConfirm(false); }}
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
                    This will activate premium for {req.subscriptionPlan?.duration_days || 30} days.
                  </p>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700">Admin Notes (optional)</Label>
                    <Textarea
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Add any notes about this approval..."
                      className="h-20 text-sm rounded-lg border-slate-200"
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
                    <Label className="text-xs font-bold text-slate-700">Rejection Reason</Label>
                    <select
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      className="w-full h-10 rounded-lg border border-slate-200 text-sm px-3 bg-white"
                    >
                      {REJECTION_REASONS.map((r) => (
                        <option key={r.value} value={r.value}>{r.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700">Admin Comment</Label>
                    <Textarea
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Explain why this payment is being rejected..."
                      className="h-20 text-sm rounded-lg border-slate-200"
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
                    <Label className="text-xs font-bold text-slate-700">Reason for re-upload</Label>
                    <Textarea
                      value={reUploadReason}
                      onChange={(e) => setReUploadReason(e.target.value)}
                      placeholder="e.g. Receipt is blurry, please upload a clearer image..."
                      className="h-24 text-sm rounded-lg border-slate-200"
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
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">Request ID</span>
                  <span className="font-mono font-bold text-slate-900">#{req.id}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">Submitted</span>
                  <span className="text-slate-700">{new Date(req.created_at).toLocaleString()}</span>
                </div>
                {req.reviewed_at && (
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Reviewed</span>
                    <span className="text-slate-700">{new Date(req.reviewed_at).toLocaleString()}</span>
                  </div>
                )}
                {req.reviewer && (
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Reviewer</span>
                    <span className="text-slate-700">{req.reviewer.name}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
