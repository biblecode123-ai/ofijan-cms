"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import {
  Crown,
  Loader2,
  ChevronRight,
  Upload,
  CheckCircle,
  Clock,
  Banknote,
  Copy,
  Check,
  X,
  ChevronLeft,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import {
  getSubscriptionPlans,
  submitPaymentProof,
  getMyPayments,
  getPaymentInstructions,
  PAYMENT_METHODS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_COLORS,
  type Plan,
  type StudentPayment,
  type PaymentInstruction,
} from "@/lib/payment-api";
import type { User } from "@/lib/api";

type Step = "select_plan" | "payment_instructions" | "upload_receipt" | "submitted";

export default function StudentSubscriptionPage() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();

  // Steps
  const [step, setStep] = useState<Step>("select_plan");
  const [plans, setPlans] = useState<Plan[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [paymentInstructions, setPaymentInstructions] = useState<PaymentInstruction | null>(null);
  const [myRequests, setMyRequests] = useState<StudentPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Payment form
  const [paymentMethod, setPaymentMethod] = useState("Telebirr");
  const [transactionId, setTransactionId] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split("T")[0]);
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [studentNotes, setStudentNotes] = useState("");
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }
    loadData();
  }, [isAuthenticated, router]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [plansData, myReqs] = await Promise.all([
        getSubscriptionPlans().catch(() => {
          return [{
            id: 1,
            name: "Premium Monthly",
            price: 200,
            duration_days: 30,
            description: "Unlock unlimited questions, AI-powered features, and premium mock exams.",
            is_active: true,
          }] as Plan[];
        }),
        getMyPayments().catch(() => ({ data: [] as StudentPayment[] })),
      ]);
      setPlans(Array.isArray(plansData) ? plansData : []);
      const my = myReqs as any;
      setMyRequests(Array.isArray(my) ? my : my?.data || []);
    } catch (err) {
      console.error("[Subscription] Load error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectPlan = async (plan: Plan) => {
    setSelectedPlan(plan);
    try {
      const instructions = await getPaymentInstructions(plan.id);
      setPaymentInstructions(instructions);
    } catch {
      setPaymentInstructions(null);
    }
    setStep("payment_instructions");
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan || !transactionId || !screenshot) {
      toast.error("Please fill in all required fields");
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("plan_id", String(selectedPlan.id));
      formData.append("amount", String(selectedPlan.price));
      formData.append("payment_method", paymentMethod);
      formData.append("transaction_id", transactionId);
      formData.append("payment_date", paymentDate);
      formData.append("screenshot", screenshot);
      if (studentNotes) formData.append("notes", studentNotes);

      await submitPaymentProof(formData);
      setStep("submitted");
      const myReqs = await getMyPayments().catch(() => ({ data: [] as StudentPayment[] }));
      const my = myReqs as any;
      setMyRequests(Array.isArray(my) ? my : my?.data || []);
      toast.success("Payment proof submitted successfully!");
    } catch (err: any) {
      toast.error(err.message || "Failed to submit payment proof");
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyToClipboard = (text: string, index?: number) => {
    navigator.clipboard.writeText(text);
    if (index !== undefined) {
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    }
  };

  const extUser = user as unknown as User;
  const isPremium = extUser?.is_premium && new Date(extUser?.premium_expires_at || "") > new Date();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#594fb6]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#594fb6]/10 text-[#594fb6] text-xs font-bold mb-2">
            <Crown className="h-3.5 w-3.5" /> Premium Subscription
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900">Unlock Premium Features</h1>
          <p className="text-slate-500">Get unlimited access to all premium study materials and AI-powered tools.</p>
        </div>

        {/* Premium Active Banner */}
        {isPremium && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-3">
            <CheckCircle className="h-6 w-6 text-emerald-500 shrink-0" />
            <div>
              <p className="font-bold text-emerald-900">Premium Active</p>
              <p className="text-sm text-emerald-700">
                {extUser?.premium_expires_at
                  ? `Valid until ${new Date(extUser.premium_expires_at).toLocaleDateString()}`
                  : "Enjoy your premium benefits!"}
              </p>
            </div>
          </div>
        )}

        {!isPremium && step === "select_plan" && (
          <>
            {/* Plans Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl mx-auto">
              {/* Free Plan */}
              <Card className="border-slate-200 hover:border-slate-300 transition-all cursor-pointer"
                onClick={() => toast.info("You're currently on the Free plan")}>
                <CardContent className="p-6 text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto">
                    <span className="text-2xl font-black text-slate-400">F</span>
                  </div>
                  <h3 className="text-xl font-bold text-slate-900">Free</h3>
                  <p className="text-3xl font-extrabold text-slate-900">ETB 0</p>
                  <div className="space-y-2 text-sm text-slate-500">
                    <p>✓ Limited Questions</p>
                    <p>✓ Basic Exams</p>
                    <p>✗ AI Features</p>
                    <p>✗ Premium Mock Exams</p>
                  </div>
                  <Button variant="outline" className="w-full rounded-xl" disabled>
                    Current Plan
                  </Button>
                </CardContent>
              </Card>

              {/* Premium Plans */}
              {plans
                .filter((p) => Number(p.price) > 0)
                .map((plan) => (
                <Card
                  key={plan.id}
                  className="border-2 border-[#594fb6]/20 hover:border-[#594fb6]/50 transition-all cursor-pointer relative overflow-hidden shadow-md"
                >
                  <div className="absolute top-0 right-0 bg-[#594fb6] text-white text-[10px] font-bold px-3 py-1 rounded-bl-xl">
                    POPULAR
                  </div>
                  <CardContent className="p-6 text-center space-y-3">
                    <div className="w-14 h-14 rounded-2xl bg-[#594fb6]/10 flex items-center justify-center mx-auto">
                      <Crown className="h-7 w-7 text-[#594fb6]" />
                    </div>
                    <h3 className="text-xl font-bold text-slate-900">{plan.name}</h3>
                    <p className="text-3xl font-extrabold text-[#594fb6]">
                      {new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB", minimumFractionDigits: 0 }).format(Number(plan.price))}
                      <span className="text-base font-medium text-slate-400">/{plan.duration_days}d</span>
                    </p>
                    <p className="text-xs text-slate-500">{plan.description}</p>
                    <Button
                      className="w-full bg-[#594fb6] hover:bg-[#4a41a0] text-white font-bold rounded-xl h-12"
                      onClick={() => handleSelectPlan(plan)}
                    >
                      Select {plan.name} <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )}

        {/* Payment Instructions Step */}
        {!isPremium && step === "payment_instructions" && selectedPlan && (
          <div className="max-w-lg mx-auto space-y-6">
            <Button variant="ghost" size="sm" onClick={() => setStep("select_plan")} className="text-slate-500 -ml-2">
              <ChevronLeft className="h-4 w-4 mr-1" /> Back to Plans
            </Button>

            <Card className="border-2 border-[#594fb6]/20 shadow-md">
              <CardContent className="p-6 space-y-4">
                <div className="text-center">
                  <div className="w-14 h-14 rounded-2xl bg-[#594fb6]/10 flex items-center justify-center mx-auto mb-3">
                    <Crown className="h-7 w-7 text-[#594fb6]" />
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">{selectedPlan.name}</h2>
                  <p className="text-2xl font-extrabold text-[#594fb6]">
                    {new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB", minimumFractionDigits: 0 }).format(Number(selectedPlan.price))}
                  </p>
                </div>

                <div className="p-4 bg-amber-50 rounded-xl border border-amber-200 space-y-3">
                  <h3 className="font-bold text-amber-900 text-sm flex items-center gap-2">
                    <Banknote className="h-4 w-4" /> Payment Instructions
                  </h3>
                  <div className="space-y-2 text-sm text-amber-800">
                    <p>1. Open your <strong>Telebirr</strong> or <strong>CBE Birr</strong> app.</p>
                    <p>2. Send <strong>ETB {selectedPlan.price}</strong> to one of the following accounts:</p>
                    {paymentInstructions?.payment_accounts && paymentInstructions.payment_accounts.length > 0 ? (
                      <div className="space-y-2 mt-2">
                        {paymentInstructions.payment_accounts.map((acc, idx) => (
                          <div key={acc.id} className="bg-white rounded-lg p-3 border border-amber-100">
                            <div className="flex items-center justify-between mb-1">
                              <p className="font-bold text-slate-900 text-xs">{acc.name}</p>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 text-[10px]"
                                onClick={() => copyToClipboard(acc.account_number, idx)}
                              >
                                {copiedIndex === idx ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                                {copiedIndex === idx ? " Copied!" : " Copy"}
                              </Button>
                            </div>
                            <p className="text-xs">
                              <span className="text-slate-500">Account:</span>{" "}
                              <span className="font-mono font-bold text-slate-900">{acc.account_number}</span>
                            </p>
                            {acc.account_holder_name && (
                              <p className="text-xs">
                                <span className="text-slate-500">Holder:</span>{" "}
                                <span className="font-medium">{acc.account_holder_name}</span>
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="bg-white rounded-lg p-3 border border-amber-100">
                        <p className="font-bold text-slate-900 text-xs">Telebirr / CBE Birr</p>
                        <p className="text-[10px] text-slate-500">Merchant Number: <strong>09XXXXXXXX</strong></p>
                      </div>
                    )}
                    <p>3. Save the transaction receipt/screenshot.</p>
                    <p>4. Upload it below for verification.</p>
                  </div>
                </div>

                <Button
                  className="w-full bg-[#594fb6] hover:bg-[#4a41a0] text-white font-bold rounded-xl h-12"
                  onClick={() => setStep("upload_receipt")}
                >
                  I've Made the Payment <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Upload Receipt Step */}
        {!isPremium && step === "upload_receipt" && selectedPlan && (
          <div className="max-w-lg mx-auto space-y-6">
            <Button variant="ghost" size="sm" onClick={() => setStep("payment_instructions")} className="text-slate-500 -ml-2">
              <ChevronLeft className="h-4 w-4 mr-1" /> Back to Instructions
            </Button>

            <Card className="border-slate-200 shadow-md">
              <CardContent className="p-6">
                <form onSubmit={handleSubmitPayment} className="space-y-5">
                  <h2 className="text-lg font-bold text-slate-900">Upload Payment Proof</h2>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700">Selected Plan</Label>
                    <Input
                      value={`${selectedPlan.name} - ETB ${selectedPlan.price}`}
                      readOnly
                      className="bg-slate-50 h-10 rounded-lg text-sm font-semibold"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700">Payment Method</Label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-full h-10 rounded-lg border border-slate-200 text-sm px-3 bg-white focus:ring-[#594fb6]/20 focus:border-[#594fb6]/50"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700">Transaction ID</Label>
                    <Input
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value)}
                      placeholder="e.g. TB45823647"
                      className="h-10 rounded-lg border-slate-200"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700">Payment Date</Label>
                    <Input
                      type="date"
                      value={paymentDate}
                      onChange={(e) => setPaymentDate(e.target.value)}
                      className="h-10 rounded-lg border-slate-200"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700">Receipt Screenshot</Label>
                    <div
                      className={cn(
                        "border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors",
                        screenshot ? "border-emerald-300 bg-emerald-50" : "border-slate-200 hover:border-[#594fb6]/30 bg-slate-50"
                      )}
                      onClick={() => document.getElementById("screenshot-upload")?.click()}
                    >
                      {screenshot ? (
                        <div className="space-y-2">
                          <CheckCircle className="h-8 w-8 text-emerald-500 mx-auto" />
                          <p className="text-sm font-medium text-emerald-700">{screenshot.name}</p>
                          <p className="text-xs text-emerald-500">{(screenshot.size / 1024).toFixed(0)} KB</p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <Upload className="h-8 w-8 text-slate-300 mx-auto" />
                          <p className="text-sm text-slate-500">Click to upload receipt screenshot</p>
                          <p className="text-xs text-slate-400">PNG, JPG, or JPEG (max 10MB)</p>
                        </div>
                      )}
                      <input
                        id="screenshot-upload"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => setScreenshot(e.target.files?.[0] || null)}
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700">Note (Optional)</Label>
                    <Textarea
                      value={studentNotes}
                      onChange={(e) => setStudentNotes(e.target.value)}
                      placeholder="Any additional information..."
                      className="h-20 text-sm rounded-lg border-slate-200"
                    />
                  </div>

                  <Button
                    type="submit"
                    className="w-full bg-[#594fb6] hover:bg-[#4a41a0] text-white font-bold rounded-xl h-12"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Upload className="h-4 w-4 mr-2" />
                    )}
                    Submit Payment Proof
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Submitted Success Step */}
        {!isPremium && step === "submitted" && (
          <div className="max-w-lg mx-auto text-center space-y-6">
            <Card className="border-emerald-200 shadow-md">
              <CardContent className="p-8 space-y-4">
                <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto">
                  <CheckCircle className="h-8 w-8 text-emerald-600" />
                </div>
                <h2 className="text-xl font-bold text-slate-900">Payment Proof Submitted!</h2>
                <div className="p-4 bg-amber-50 rounded-xl border border-amber-200">
                  <div className="flex items-center gap-2 justify-center mb-2">
                    <Clock className="h-5 w-5 text-amber-600" />
                    <span className="font-bold text-amber-800">Pending Verification</span>
                  </div>
                  <p className="text-sm text-amber-700">Our finance team will verify within 24 hours.</p>
                </div>
                <p className="text-sm text-slate-500">
                  You will be notified once an admin reviews your payment.
                </p>
                <Button
                  className="bg-[#594fb6] hover:bg-[#4a41a0] text-white font-bold rounded-xl"
                  onClick={() => router.push("/student/simple-dashboard")}
                >
                  Back to Dashboard
                </Button>
              </CardContent>
            </Card>
          </div>
        )}

        {/* My Payment Requests History */}
        {myRequests.length > 0 && (
          <Card className="border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Clock className="h-5 w-5 text-[#594fb6]" /> My Payment Requests
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {myRequests.map((req) => (
                  <div key={req.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {req.plan_name || "Premium"} — {new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB", minimumFractionDigits: 0 }).format(req.amount)}
                      </p>
                      <p className="text-xs text-slate-400">
                        {req.submitted_at ? new Date(req.submitted_at).toLocaleDateString() : ""} · {req.payment_method || ""}
                      </p>
                    </div>
                    <Badge variant="outline" className={cn("font-medium text-[10px]", PAYMENT_STATUS_COLORS[req.status])}>
                      {PAYMENT_STATUS_LABELS[req.status]}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
