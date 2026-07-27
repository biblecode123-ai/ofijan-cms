"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { fetchApi } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import {
  Crown, CheckCircle2, XCircle, Clock, Loader2, Upload,
  ShieldCheck, CreditCard, Calendar, AlertCircle, Ban,
  ChevronRight, FileText, RefreshCw, Zap, Sparkles,
  ArrowLeft,
} from "lucide-react";

// ─── Types ──────────────────────────────────────────────

interface Plan {
  id: number;
  name: string;
  price: number;
  currency: string;
  duration_days: number;
  billing_cycle: string;
  is_premium: boolean;
  description: string | null;
  features: string[] | Record<string, any>;
}

interface PaymentRecord {
  id: number;
  plan_id: number;
  plan_name?: string;
  amount: number;
  status: "pending" | "approved" | "rejected";
  screenshot?: string;
  transaction_id?: string;
  payment_method?: string;
  notes?: string;
  admin_note?: string;
  created_at: string;
  approved_at?: string;
  plan?: { name: string };
}

interface UserSubscription {
  is_premium: boolean;
  plan_name?: string;
  plan_id?: number;
  end_date?: string;
  start_date?: string;
  days_left?: number;
}

// ─── Default Payment Accounts (for reference) ──────────

const paymentAccounts = [
  { id: 1, bank: "Commercial Bank of Ethiopia", account: "1000234567890", holder: "Ofijan PLC" },
  { id: 2, bank: "Awash Bank", account: "1234567890123", holder: "Ofijan PLC" },
  { id: 3, bank: "Tele Birr", account: "+251911234567", holder: "Ofijan" },
];

// ─── Helper Components ──────────────────────────────────

function PlanCardSkeleton() {
  return (
    <div className="animate-pulse p-6 rounded-2xl border border-slate-200 bg-white space-y-4">
      <div className="h-4 bg-slate-200 rounded w-1/3" />
      <div className="h-10 bg-slate-200 rounded w-1/2" />
      <div className="h-3 bg-slate-200 rounded w-2/3" />
      <div className="space-y-2 pt-4">
        {[1, 2, 3].map((i) => <div key={i} className="h-3 bg-slate-100 rounded w-full" />)}
      </div>
      <div className="h-12 bg-slate-200 rounded-xl mt-4" />
    </div>
  );
}

// ─── Main Page ──────────────────────────────────────────

export default function StudentSubscriptionPage() {
  const { user, isAuthenticated } = useAuthStore();

  // State
  const [plans, setPlans] = useState<Plan[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [plansLoading, setPlansLoading] = useState(true);
  const [subscription, setSubscription] = useState<UserSubscription | null>(null);

  // Payment flow
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [transactionId, setTransactionId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Manual");
  const [notes, setNotes] = useState("");
  const [selectedAccount, setSelectedAccount] = useState<number | null>(null);

  // Plan details dialog
  const [showPlanDetails, setShowPlanDetails] = useState<Plan | null>(null);

  // ─── Fetch Data ─────────────────────────────────────

  const fetchAll = useCallback(async () => {
    try {
      setPlansLoading(true);

      // Fetch plans from the student-facing endpoint (now excludes Free)
      const plansRes = await fetchApi<any>("/plans");
      const plansData = Array.isArray(plansRes) ? plansRes : plansRes?.data || [];
      setPlans(plansData);

      // Fetch user's payment history
      const paymentsRes = await fetchApi<any>("/payments/my").catch(() => null);
      if (paymentsRes) {
        const pData = Array.isArray(paymentsRes)
          ? paymentsRes
          : paymentsRes?.data?.data || paymentsRes?.data || [];
        setPayments(Array.isArray(pData) ? pData : []);
      }

      // Check subscription status from user data
      if (user) {
        const userData = user as any;
        setSubscription({
          is_premium: userData.is_premium || false,
          plan_name: userData.subscription_plan_name || undefined,
          plan_id: userData.subscription_plan_id || undefined,
          end_date: userData.premium_expires_at || undefined,
          days_left: userData.subscription_days_left || undefined,
        });
      }
    } catch (err) {
      console.error("Failed to load subscription data:", err);
      toast.error("Failed to load subscription options");
    } finally {
      setPlansLoading(false);
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (isAuthenticated) fetchAll();
  }, [isAuthenticated, fetchAll]);

  // ─── Payment Submission ─────────────────────────────

  const handleSubmitPayment = async () => {
    if (!selectedPlan) return;
    if (!screenshot) {
      toast.error("Please upload a payment screenshot");
      return;
    }
    if (screenshot.size > 10 * 1024 * 1024) {
      toast.error("Screenshot must be less than 10MB");
      return;
    }

    try {
      setSubmitting(true);

      const formData = new FormData();
      formData.append("plan_id", String(selectedPlan.id));
      formData.append("amount", String(selectedPlan.price));
      formData.append("screenshot", screenshot);
      formData.append("payment_method", paymentMethod);
      if (transactionId) formData.append("transaction_id", transactionId);
      if (notes) formData.append("notes", notes);
      if (selectedAccount) formData.append("payment_account_id", String(selectedAccount));

      await fetchApi("/payments/submit-proof", {
        method: "POST",
        body: formData,
        headers: {}, // Let browser set Content-Type with boundary for FormData
      });

      toast.success("Payment proof submitted! Our team will verify it shortly.");
      setShowPaymentDialog(false);
      resetPaymentForm();
      fetchAll();
    } catch (err: any) {
      toast.error(err?.message || "Failed to submit payment proof");
    } finally {
      setSubmitting(false);
    }
  };

  const resetPaymentForm = () => {
    setSelectedPlan(null);
    setScreenshot(null);
    setTransactionId("");
    setPaymentMethod("Manual");
    setNotes("");
    setSelectedAccount(null);
  };

  const initiatePayment = async (plan: Plan) => {
    setSelectedPlan(plan);
    setShowPaymentDialog(true);
  };

  // ─── Derived Data ───────────────────────────────────

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved": return <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200"><CheckCircle2 className="h-3 w-3 mr-1" /> Approved</Badge>;
      case "rejected": return <Badge className="bg-red-100 text-red-700 border-red-200"><XCircle className="h-3 w-3 mr-1" /> Rejected</Badge>;
      case "pending": return <Badge className="bg-amber-100 text-amber-700 border-amber-200"><Clock className="h-3 w-3 mr-1" /> Pending</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  const daysLeft = subscription?.days_left;
  const isExpiring = daysLeft != null && daysLeft <= 30 && daysLeft > 0;
  const isExpired = daysLeft != null && daysLeft <= 0;

  // ─── Loading ─────────────────────────────────────────

  if (loading) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto">
        <div className="flex items-center gap-2 mb-8"><Crown className="h-6 w-6 text-amber-500" /><h1 className="text-2xl font-bold text-slate-900">Subscription</h1></div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <PlanCardSkeleton /><PlanCardSkeleton /><PlanCardSkeleton />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-amber-100 rounded-xl">
            <Crown className="h-6 w-6 text-amber-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Subscription</h1>
            <p className="text-sm text-slate-500">Manage your plan and payment history</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={fetchAll} disabled={plansLoading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${plansLoading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* CURRENT PLAN STATUS */}
      {subscription && (
        <Card className={`border-2 rounded-2xl overflow-hidden ${
          subscription.is_premium
            ? isExpired ? "border-red-200 bg-red-50/30"
              : isExpiring ? "border-orange-200 bg-orange-50/30"
              : "border-amber-200 bg-amber-50/30"
            : "border-slate-200"
        }`}>
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <div className={`p-3 rounded-xl ${
                subscription.is_premium
                  ? isExpired ? "bg-red-100" : isExpiring ? "bg-orange-100" : "bg-amber-100"
                  : "bg-slate-100"
              }`}>
                {subscription.is_premium
                  ? <Crown className={`h-8 w-8 ${isExpired ? "text-red-500" : isExpiring ? "text-orange-500" : "text-amber-500"}`} />
                  : <Sparkles className="h-8 w-8 text-slate-400" />
                }
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-bold text-slate-900">
                    {subscription.is_premium ? (subscription.plan_name || "Premium") : "Free"} Plan
                  </h2>
                  <Badge className={subscription.is_premium
                    ? isExpired ? "bg-red-100 text-red-700" : isExpiring ? "bg-orange-100 text-orange-700" : "bg-emerald-100 text-emerald-700"
                    : "bg-slate-100 text-slate-600"
                  }>
                    {subscription.is_premium ? (isExpired ? "Expired" : isExpiring ? "Expiring Soon" : "Active") : "Currently Active"}
                  </Badge>
                </div>
                <p className="text-sm text-slate-500 mt-1">
                  {subscription.is_premium
                    ? subscription.end_date
                      ? `Valid until ${new Date(subscription.end_date).toLocaleDateString()}`
                      : "Lifetime access"
                    : "You're on the Free plan. Upgrade to unlock all features."}
                </p>
                {daysLeft != null && daysLeft > 0 && (
                  <p className="text-xs font-medium text-slate-400 mt-1">
                    {daysLeft} day{daysLeft !== 1 ? "s" : ""} remaining
                  </p>
                )}
              </div>
              {!subscription.is_premium && plans.length > 0 && (
                <div className="shrink-0 self-start sm:self-center">
                  <Button
                    className="bg-amber-500 hover:bg-amber-600 text-white shadow-sm"
                    onClick={() => document.getElementById("plans-section")?.scrollIntoView({ behavior: "smooth" })}
                  >
                    <Crown className="h-4 w-4 mr-2" /> Upgrade
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* PLANS SECTION */}
      <div id="plans-section">
        <div className="flex items-center gap-2 mb-5">
          <CreditCard className="h-5 w-5 text-slate-500" />
          <h2 className="text-xl font-bold text-slate-900">Available Plans</h2>
        </div>

        {plansLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <PlanCardSkeleton /><PlanCardSkeleton /><PlanCardSkeleton />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Always show Free plan card with "Currently Active" badge */}
            <Card className="relative border-2 border-slate-200 rounded-2xl overflow-hidden hover:shadow-lg transition-all duration-300 bg-white">
              <div className="absolute top-4 right-4">
                <Badge className="bg-slate-100 text-slate-600 border-slate-200 text-[10px]">
                  <CheckCircle2 className="h-3 w-3 mr-1 text-emerald-500" />
                  Currently Active
                </Badge>
              </div>
              <CardHeader className="pb-2 pt-8 px-6">
                <div className="flex items-center gap-2 mb-2">
                  <div className="p-1.5 bg-slate-100 rounded-lg"><Sparkles className="h-5 w-5 text-slate-500" /></div>
                  <CardTitle className="text-lg font-bold text-slate-900">Free</CardTitle>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-black text-slate-900">ETB 0</span>
                  <span className="text-sm text-slate-400">/year</span>
                </div>
                <CardDescription className="text-xs text-slate-500 mt-1">
                  Basic access to get started
                </CardDescription>
              </CardHeader>
              <CardContent className="px-6 pb-6 space-y-4">
                <ul className="space-y-2 text-sm">
                  <li className="flex items-center gap-2 text-slate-600"><CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" /> 2 exams per day</li>
                  <li className="flex items-center gap-2 text-slate-600"><CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" /> 10 questions per exam</li>
                  <li className="flex items-center gap-2 text-slate-600"><CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" /> Basic performance stats</li>
                  <li className="flex items-center gap-2 text-slate-500"><Ban className="h-4 w-4 text-slate-300 shrink-0" /> Advanced analytics</li>
                  <li className="flex items-center gap-2 text-slate-500"><Ban className="h-4 w-4 text-slate-300 shrink-0" /> Ad-free experience</li>
                </ul>
                <div className="pt-2">
                  <Button variant="outline" className="w-full rounded-xl border-slate-200 text-slate-500" disabled>
                    {subscription?.is_premium ? "Downgrade" : "Current Plan"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Premium plans from API */}
            {plans.length === 0 && !plansLoading && (
              <div className="col-span-full text-center py-16 text-slate-400 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                <Crown className="h-12 w-12 mx-auto mb-3 opacity-30" />
                <p className="text-lg font-semibold text-slate-500 mb-1">No premium plans available</p>
                <p className="text-sm">Check back later for upgrade options.</p>
              </div>
            )}
            {plans.map((plan) => {
              const isCurrent = subscription?.is_premium && (subscription.plan_id === plan.id || subscription.plan_name === plan.name);
              return (
                <Card key={plan.id} className={`relative border-2 rounded-2xl overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-1 ${
                  isCurrent
                    ? "border-amber-300 bg-amber-50/20 shadow-md"
                    : "border-slate-200 bg-white"
                }`}>
                  {plan.name.toLowerCase().includes("premium") && (
                    <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-400 to-amber-600" />
                  )}
                  {isCurrent && (
                    <div className="absolute top-3 right-3">
                      <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 text-[10px]">
                        <CheckCircle2 className="h-3 w-3 mr-1" /> Current Plan
                      </Badge>
                    </div>
                  )}
                  <CardHeader className="pb-2 pt-8 px-6">
                    <div className="flex items-center gap-2 mb-2">
                      <div className={`p-1.5 rounded-lg ${isCurrent ? "bg-amber-100" : "bg-amber-50"}`}>
                        <Crown className={`h-5 w-5 ${isCurrent ? "text-amber-600" : "text-amber-400"}`} />
                      </div>
                      <CardTitle className="text-lg font-bold text-slate-900">{plan.name}</CardTitle>
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-black text-slate-900">ETB {plan.price}</span>
                      <span className="text-sm text-slate-400">/{plan.billing_cycle}</span>
                    </div>
                    <CardDescription className="text-xs text-slate-500 mt-1">
                      {plan.description || `Full access for ${plan.duration_days} days`}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="px-6 pb-6 space-y-4">
                    <ul className="space-y-2 text-sm">
                      {plan.features && Array.isArray(plan.features) && plan.features.length > 0
                        ? plan.features.map((f, i) => (
                            <li key={i} className="flex items-center gap-2 text-slate-600">
                              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" /> {f}
                            </li>
                          ))
                        : [
                            <li key="1" className="flex items-center gap-2 text-slate-600"><CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" /> Unlimited exam attempts</li>,
                            <li key="2" className="flex items-center gap-2 text-slate-600"><CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" /> Full question bank access</li>,
                            <li key="3" className="flex items-center gap-2 text-slate-600"><CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" /> Advanced analytics</li>,
                          ]}
                    </ul>
                    <Button
                      className={`w-full rounded-xl ${isCurrent ? "border-emerald-200 text-emerald-700" : "bg-amber-500 hover:bg-amber-600 text-white shadow-sm"}`}
                      variant={isCurrent ? "outline" : "default"}
                      disabled={isCurrent}
                      onClick={() => initiatePayment(plan)}
                    >
                      {isCurrent ? (
                        <><CheckCircle2 className="h-4 w-4 mr-2" /> Current Plan</>
                      ) : (
                        <><Crown className="h-4 w-4 mr-2" /> Upgrade Now</>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* PAYMENT INSTRUCTIONS */}
      {!subscription?.is_premium && (
        <Card className="rounded-2xl border-slate-200 bg-gradient-to-br from-blue-50 to-indigo-50">
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div className="p-2 bg-blue-100 rounded-xl shrink-0"><ShieldCheck className="h-6 w-6 text-blue-600" /></div>
              <div>
                <h3 className="font-bold text-slate-900 mb-1">How to Upgrade</h3>
                <ol className="space-y-2 text-sm text-slate-600">
                  <li className="flex items-start gap-2"><span className="font-bold text-blue-600 shrink-0">1.</span> Select a premium plan above and click <strong>"Upgrade Now"</strong></li>
                  <li className="flex items-start gap-2"><span className="font-bold text-blue-600 shrink-0">2.</span> Make a payment to one of the following accounts:</li>
                </ol>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3 mb-3">
                  {paymentAccounts.map((acc) => (
                    <div key={acc.id} className="bg-white rounded-xl p-3 border border-slate-200 text-xs">
                      <p className="font-bold text-slate-900">{acc.bank}</p>
                      <p className="text-slate-600 font-mono mt-1">{acc.account}</p>
                      <p className="text-slate-400">{acc.holder}</p>
                    </div>
                  ))}
                </div>
                <ol className="space-y-2 text-sm text-slate-600" start={3}>
                  <li className="flex items-start gap-2"><span className="font-bold text-blue-600 shrink-0">3.</span> Upload the payment receipt screenshot through the dialog</li>
                  <li className="flex items-start gap-2"><span className="font-bold text-blue-600 shrink-0">4.</span> Wait for admin approval (usually within 24 hours)</li>
                </ol>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* PAYMENT HISTORY */}
      <Tabs defaultValue="history" className="space-y-4">
        <TabsList className="bg-white border border-slate-200 rounded-xl p-1">
          <TabsTrigger value="history" className="rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white text-slate-600 text-xs px-4 py-2">
            <Clock className="h-3.5 w-3.5 mr-1.5" /> Payment History
          </TabsTrigger>
          <TabsTrigger value="accounts" className="rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white text-slate-600 text-xs px-4 py-2">
            <CreditCard className="h-3.5 w-3.5 mr-1.5" /> Payment Accounts
          </TabsTrigger>
        </TabsList>

        <TabsContent value="history">
          <Card className="rounded-2xl border-slate-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <FileText className="h-5 w-5 text-slate-500" />
                Your Payment Requests
              </CardTitle>
            </CardHeader>
            <CardContent>
              {payments.length === 0 ? (
                <div className="text-center py-8 text-slate-400">
                  <Upload className="h-10 w-10 mx-auto mb-3 opacity-20" />
                  <p className="text-sm font-medium">No payment requests yet</p>
                  <p className="text-xs mt-1">Select a plan above to upgrade.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {payments.map((payment) => (
                    <div key={payment.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg ${
                          payment.status === "approved" ? "bg-emerald-100" :
                          payment.status === "rejected" ? "bg-red-100" : "bg-amber-100"
                        }`}>
                          {payment.status === "approved" ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> :
                           payment.status === "rejected" ? <XCircle className="h-5 w-5 text-red-600" /> :
                           <Clock className="h-5 w-5 text-amber-600" />}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900 text-sm">
                            {payment.plan_name || payment.plan?.name || `Plan #${payment.plan_id}`}
                          </p>
                          <p className="text-xs text-slate-500">
                            ETB {Number(payment.amount).toLocaleString()} · {new Date(payment.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        {getStatusBadge(payment.status)}
                        {payment.admin_note && payment.status === "rejected" && (
                          <p className="text-[10px] text-red-500 mt-1 max-w-[150px] truncate">{payment.admin_note}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="accounts">
          <Card className="rounded-2xl border-slate-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-slate-500" />
                Accepted Payment Accounts
              </CardTitle>
              <CardDescription>Send your payment to any of these accounts and upload the receipt</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {paymentAccounts.map((acc) => (
                  <div key={acc.id} className="p-4 border border-slate-200 rounded-xl bg-white hover:shadow-sm transition-shadow">
                    <div className="p-2 bg-blue-50 rounded-lg w-fit mb-3">
                      <CreditCard className="h-5 w-5 text-blue-600" />
                    </div>
                    <p className="font-bold text-slate-900 text-sm">{acc.bank}</p>
                    <p className="font-mono text-sm text-slate-600 mt-1">{acc.account}</p>
                    <p className="text-xs text-slate-400 mt-1">Account holder: {acc.holder}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* PAYMENT DIALOG */}
      <Dialog open={showPaymentDialog} onOpenChange={(open) => { if (!open) { setShowPaymentDialog(false); resetPaymentForm(); } }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-amber-500" />
              Upgrade to {selectedPlan?.name || "Premium"}
            </DialogTitle>
            <DialogDescription>
              Complete your payment to activate {selectedPlan?.name || "Premium"} for {selectedPlan?.duration_days || 365} days.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-4">
            {/* Plan Info */}
            {selectedPlan && (
              <div className="flex items-center justify-between p-4 bg-amber-50 rounded-xl border border-amber-100">
                <div>
                  <p className="font-bold text-slate-900">{selectedPlan.name}</p>
                  <p className="text-xs text-slate-500">{selectedPlan.duration_days} days access</p>
                </div>
                <div className="text-right">
                  <p className="text-xl font-black text-amber-600">ETB {selectedPlan.price}</p>
                  <p className="text-xs text-slate-400">One-time payment</p>
                </div>
              </div>
            )}

            {/* Payment Account Selection */}
            <div className="space-y-2">
              <Label>Send payment to</Label>
              <Select value={selectedAccount?.toString() || ""} onValueChange={(v) => setSelectedAccount(Number(v))}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a payment account..." />
                </SelectTrigger>
                <SelectContent>
                  {paymentAccounts.map((acc) => (
                    <SelectItem key={acc.id} value={String(acc.id)}>
                      {acc.bank} — {acc.account}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Upload Screenshot */}
            <div className="space-y-2">
              <Label htmlFor="screenshot">Upload Payment Receipt</Label>
              <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center hover:border-amber-300 transition-colors cursor-pointer"
                onClick={() => document.getElementById("screenshot-input")?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files[0];
                  if (file && file.type.startsWith("image/")) setScreenshot(file);
                }}
              >
                {screenshot ? (
                  <div className="flex items-center justify-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                    <span className="text-sm font-medium text-slate-700">{screenshot.name}</span>
                    <span className="text-xs text-slate-400">({(screenshot.size / 1024).toFixed(0)} KB)</span>
                  </div>
                ) : (
                  <>
                    <Upload className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                    <p className="text-sm text-slate-500">Click or drag to upload payment receipt</p>
                    <p className="text-xs text-slate-400 mt-1">JPG, PNG or WebP (max 10MB)</p>
                  </>
                )}
                <input id="screenshot-input" type="file" accept="image/*" className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) setScreenshot(f); }} />
              </div>
            </div>

            {/* Transaction Details */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="txnId">Transaction ID (optional)</Label>
                <Input id="txnId" placeholder="e.g., TRX-12345" value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="method">Payment Method</Label>
                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                  <SelectTrigger id="method"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Manual">Manual Transfer</SelectItem>
                    <SelectItem value="TeleBirr">Tele Birr</SelectItem>
                    <SelectItem value="CBE">CBE Birr</SelectItem>
                    <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label htmlFor="notes">Notes (optional)</Label>
              <Input id="notes" placeholder="Any additional information..." value={notes}
                onChange={(e) => setNotes(e.target.value)} />
            </div>

            {/* Info Box */}
            <div className="p-3 bg-blue-50 rounded-xl flex items-start gap-3 border border-blue-100">
              <AlertCircle className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
              <p className="text-xs text-blue-700 leading-relaxed">
                Your payment will be reviewed by our team. Once approved, your premium access will be activated immediately.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowPaymentDialog(false); resetPaymentForm(); }}>Cancel</Button>
            <Button onClick={handleSubmitPayment} disabled={submitting || !screenshot} className="bg-amber-500 hover:bg-amber-600 text-white">
              {submitting ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Submitting...</>
              ) : (
                <><Upload className="h-4 w-4 mr-2" /> Submit Payment Proof</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
