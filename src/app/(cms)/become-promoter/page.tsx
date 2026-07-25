"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  Gift, CheckCircle2, XCircle, Clock, Loader2, ArrowLeft, Send,
  AlertTriangle, Sparkles, DollarSign, ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { fetchApi } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";

type ApplicationStatus = "none" | "pending" | "approved" | "rejected" | "suspended";

interface ApplicationForm {
  full_name: string;
  phone: string;
  email: string;
  country: string;
  city: string;
  telegram: string;
  whatsapp: string;
  marketing_experience: string;
  reason: string;
  payment_method: string;
  payment_email: string;
  payment_phone: string;
  additional_notes: string;
}

const COUNTRIES = [
  "Ethiopia", "Kenya", "Uganda", "Tanzania", "Rwanda",
  "Somalia", "Sudan", "South Sudan", "Djibouti", "Eritrea",
];

const CITIES = [
  "Addis Ababa", "Adama", "Bahir Dar", "Dire Dawa", "Mekelle",
  "Hawassa", "Gondar", "Jimma", "Harar", "Debre Zeit",
];

const PAYMENT_METHODS = [
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "mobile_money", label: "Mobile Money (M-Pesa / Telebirr)" },
  { value: "paypal", label: "PayPal" },
];

export default function BecomePromoterPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<ApplicationStatus>("none");
  const [existingApp, setExistingApp] = useState<any>(null);

  const [form, setForm] = useState<ApplicationForm>({
    full_name: "",
    phone: "",
    email: "",
    country: "Ethiopia",
    city: "Addis Ababa",
    telegram: "",
    whatsapp: "",
    marketing_experience: "",
    reason: "",
    payment_method: "mobile_money",
    payment_email: "",
    payment_phone: "",
    additional_notes: "",
  });

  // Check existing application on mount
  useEffect(() => {
    const checkStatus = async () => {
      try {
        const result = await fetchApi<any>("/promoter/application-status");
        setStatus(result.status || "none");
        if (result.application) {
          setExistingApp(result.application);
        }
      } catch {
        // API not available yet
      } finally {
        setLoading(false);
      }
    };
    checkStatus();
  }, []);

  // Pre-fill user data
  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        full_name: prev.full_name || user.name || "",
        email: prev.email || user.email || "",
      }));
    }
  }, [user]);

  const updateField = (field: keyof ApplicationForm, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.full_name || !form.phone || !form.reason) {
      toast.error("Please fill in all required fields");
      return;
    }

    setSubmitting(true);
    try {
      await fetchApi<any>("/promoter/apply", {
        method: "POST",
        body: JSON.stringify(form),
      });
      toast.success("Application submitted! We'll review it shortly.");
      setStatus("pending");
    } catch (err: any) {
      toast.error(err.message || "Network error. Please try again later.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-4">
        <Skeleton className="h-96 w-full max-w-2xl rounded-2xl" />
      </div>
    );
  }

  // Status display when already applied/approved
  if (status !== "none") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-lg rounded-2xl border-none shadow-xl">
          <CardContent className="p-8 text-center">
            {status === "pending" && (
              <>
                <div className="p-4 bg-amber-50 rounded-full w-fit mx-auto mb-4">
                  <Clock className="h-10 w-10 text-amber-600" />
                </div>
                <h2 className="text-2xl font-extrabold text-slate-900 mb-2">Application Under Review</h2>
                <p className="text-slate-500 mb-4">
                  Your application is being reviewed by our team. We'll notify you once a decision is made.
                </p>
                <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-100 text-sm px-4 py-1.5">
                  <Clock className="h-3.5 w-3.5 mr-1.5" /> Pending Review
                </Badge>
              </>
            )}
            {status === "approved" && (
              <>
                <div className="p-4 bg-emerald-50 rounded-full w-fit mx-auto mb-4">
                  <CheckCircle2 className="h-10 w-10 text-emerald-600" />
                </div>
                <h2 className="text-2xl font-extrabold text-slate-900 mb-2">You're a Promoter!</h2>
                <p className="text-slate-500 mb-4">
                  Your application has been approved. Start sharing your referral links.
                </p>
                <Button className="bg-[#594fb6] hover:bg-[#4a41a0]" onClick={() => router.push("/promoter/dashboard")}>
                  <Sparkles className="h-4 w-4 mr-2" /> Go to Dashboard
                </Button>
              </>
            )}
            {status === "rejected" && (
              <>
                <div className="p-4 bg-red-50 rounded-full w-fit mx-auto mb-4">
                  <XCircle className="h-10 w-10 text-red-600" />
                </div>
                <h2 className="text-2xl font-extrabold text-slate-900 mb-2">Application Not Approved</h2>
                {existingApp?.rejection_reason && (
                  <p className="text-slate-500 mb-2">Reason: {existingApp.rejection_reason}</p>
                )}
                <p className="text-slate-400 text-sm mb-4">You may reapply with additional information.</p>
              </>
            )}
            {status === "suspended" && (
              <>
                <div className="p-4 bg-red-50 rounded-full w-fit mx-auto mb-4">
                  <AlertTriangle className="h-10 w-10 text-red-600" />
                </div>
                <h2 className="text-2xl font-extrabold text-slate-900 mb-2">Account Suspended</h2>
                <p className="text-slate-500 mb-4">Your promoter account has been suspended. Contact support.</p>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center max-w-xl mx-auto mb-2">
          <div className="p-3 bg-[#594fb6]/10 rounded-2xl w-fit mx-auto mb-4">
            <Gift className="h-8 w-8 text-[#594fb6]" />
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Become a Promoter</h1>
          <p className="text-slate-500 mt-2">
            Earn commissions by referring students to Ofijan. Share your unique referral link and earn
            <span className="font-bold text-[#594fb6]"> up to 40% </span>
            on premium subscriptions and ad revenue.
          </p>
        </div>

        {/* Commission Info Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="bg-gradient-to-br from-amber-50 to-amber-100/50 border-amber-200/50">
            <CardContent className="p-5 flex items-start gap-4">
              <div className="p-2 bg-amber-500/10 rounded-xl shrink-0">
                <DollarSign className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Free Users</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Earn <span className="font-bold text-amber-600">30%</span> of advertising revenue from referred free users.
                </p>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-emerald-50 to-emerald-100/50 border-emerald-200/50">
            <CardContent className="p-5 flex items-start gap-4">
              <div className="p-2 bg-emerald-500/10 rounded-xl shrink-0">
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Premium Users</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Earn <span className="font-bold text-emerald-600">40%</span> commission on every premium subscription purchase.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Application Form */}
        <Card className="rounded-2xl border-none shadow-xl">
          <CardHeader className="pb-6">
            <CardTitle className="text-xl font-extrabold text-slate-900">Application Form</CardTitle>
            <CardDescription>Fill out the form below to apply as a promoter.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Personal Info */}
              <div>
                <h3 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#594fb6]" /> Personal Information
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="full_name" className="text-xs font-bold text-slate-700">
                      Full Name <span className="text-red-500">*</span>
                    </Label>
                    <Input id="full_name" value={form.full_name} onChange={(e) => updateField("full_name", e.target.value)}
                      className="rounded-lg border-slate-200 h-11" placeholder="Your full name" required />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="phone" className="text-xs font-bold text-slate-700">
                      Phone Number <span className="text-red-500">*</span>
                    </Label>
                    <Input id="phone" value={form.phone} onChange={(e) => updateField("phone", e.target.value)}
                      className="rounded-lg border-slate-200 h-11" placeholder="+251 91X XXX XXXX" required />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="email" className="text-xs font-bold text-slate-700">Email</Label>
                    <Input id="email" type="email" value={form.email} onChange={(e) => updateField("email", e.target.value)}
                      className="rounded-lg border-slate-200 h-11" placeholder="your@email.com" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="country" className="text-xs font-bold text-slate-700">Country</Label>
                    <Select value={form.country} onValueChange={(v) => updateField("country", v)}>
                      <SelectTrigger className="h-11 rounded-lg border-slate-200"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {COUNTRIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="city" className="text-xs font-bold text-slate-700">City/Region</Label>
                    <Select value={form.city} onValueChange={(v) => updateField("city", v)}>
                      <SelectTrigger className="h-11 rounded-lg border-slate-200"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {CITIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Social Media */}
              <div>
                <h3 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#594fb6]" /> Social Media (Optional)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="telegram" className="text-xs font-bold text-slate-700">Telegram</Label>
                    <Input id="telegram" value={form.telegram} onChange={(e) => updateField("telegram", e.target.value)}
                      className="rounded-lg border-slate-200 h-11" placeholder="@username" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="whatsapp" className="text-xs font-bold text-slate-700">WhatsApp</Label>
                    <Input id="whatsapp" value={form.whatsapp} onChange={(e) => updateField("whatsapp", e.target.value)}
                      className="rounded-lg border-slate-200 h-11" placeholder="+251 9X XXXX XXXX" />
                  </div>
                </div>
              </div>

              {/* Experience & Reason */}
              <div>
                <h3 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#594fb6]" /> Marketing Experience
                </h3>
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="marketing_experience" className="text-xs font-bold text-slate-700">
                      Marketing Experience
                    </Label>
                    <Textarea id="marketing_experience" value={form.marketing_experience}
                      onChange={(e) => updateField("marketing_experience", e.target.value)}
                      className="rounded-lg border-slate-200 min-h-[80px] resize-none"
                      placeholder="Tell us about any marketing experience you have (optional)" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reason" className="text-xs font-bold text-slate-700">
                      Why do you want to become a promoter? <span className="text-red-500">*</span>
                    </Label>
                    <Textarea id="reason" value={form.reason}
                      onChange={(e) => updateField("reason", e.target.value)}
                      className="rounded-lg border-slate-200 min-h-[100px] resize-none"
                      placeholder="Share your motivation and how you plan to promote Ofijan..." required />
                  </div>
                </div>
              </div>

              {/* Payment Info */}
              <div>
                <h3 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#594fb6]" /> Payment Details
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="payment_method" className="text-xs font-bold text-slate-700">Payment Method</Label>
                    <Select value={form.payment_method} onValueChange={(v) => updateField("payment_method", v)}>
                      <SelectTrigger className="h-11 rounded-lg border-slate-200"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {PAYMENT_METHODS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="payment_email" className="text-xs font-bold text-slate-700">Payment Email</Label>
                    <Input id="payment_email" type="email" value={form.payment_email}
                      onChange={(e) => updateField("payment_email", e.target.value)}
                      className="rounded-lg border-slate-200 h-11" placeholder="email@example.com" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="payment_phone" className="text-xs font-bold text-slate-700">Payment Phone</Label>
                    <Input id="payment_phone" value={form.payment_phone}
                      onChange={(e) => updateField("payment_phone", e.target.value)}
                      className="rounded-lg border-slate-200 h-11" placeholder="+251 9X XXXX XXXX" />
                  </div>
                </div>
              </div>

              {/* Additional Notes */}
              <div className="space-y-1.5">
                <Label htmlFor="additional_notes" className="text-xs font-bold text-slate-700">Additional Notes</Label>
                <Textarea id="additional_notes" value={form.additional_notes}
                  onChange={(e) => updateField("additional_notes", e.target.value)}
                  className="rounded-lg border-slate-200 min-h-[80px] resize-none"
                  placeholder="Any additional information you'd like to share..." />
              </div>

              {/* Submit */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <Button type="button" variant="ghost" onClick={() => router.back()}
                  className="text-slate-400 h-11 px-4 rounded-lg">
                  <ArrowLeft className="h-4 w-4 mr-2" /> Back
                </Button>
                <Button type="submit" disabled={submitting || !form.full_name || !form.phone || !form.reason}
                  className="bg-[#594fb6] hover:bg-[#4a41a0] h-11 px-8 rounded-lg font-bold text-white border-none">
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
                  Submit Application
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
