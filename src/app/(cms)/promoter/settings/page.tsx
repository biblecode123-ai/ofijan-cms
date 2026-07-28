"use client";

import React, { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { fetchApi } from "@/lib/api";
import {
  Settings, User, CreditCard, QrCode, Copy, CheckCircle2,
  RefreshCw, Save, Loader2, Smartphone, Mail, Banknote,
  Globe, Shield, Clock, AlertTriangle,
  MessageCircle, Send, Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ─── Types ──────────────────────────────────────────────

interface PromoterProfile {
  id: string;
  user_id: number;
  promoter_code: string;
  status: string;
  payment_email: string | null;
  payment_phone: string | null;
  payment_method: string | null;
  notes: string | null;
  approved_at: string | null;
  suspended_at: string | null;
  created_at: string;
  updated_at: string;
  user: {
    id: number;
    name: string;
    email: string;
    phone?: string;
    avatar_url?: string | null;
  } | null;
  wallet: {
    balance_approved: number;
    balance_pending: number;
    balance_paid: number;
  } | null;
}

interface UpdateProfileData {
  payment_email?: string | null;
  payment_phone?: string | null;
  payment_method?: string | null;
  payment_details?: Record<string, any> | null;
}

// ─── Helpers ────────────────────────────────────────────

const fmtCurr = (v: number) => new Intl.NumberFormat("en-ET", {
  style: "currency", currency: "ETB", minimumFractionDigits: 0, maximumFractionDigits: 0,
}).format(v);

const STATUS_STYLES: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-100",
  pending: "bg-amber-50 text-amber-700 border-amber-100",
  suspended: "bg-red-50 text-red-700 border-red-100",
  rejected: "bg-slate-50 text-slate-500 border-slate-200",
};

// ─── Page ──────────────────────────────────────────────

export default function PromoterSettingsPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("profile");
  const [copied, setCopied] = useState(false);

  // ── Fetch Profile ──

  const { data: profile, isLoading, error, refetch } = useQuery<PromoterProfile>({
    queryKey: ["promoter", "profile"],
    queryFn: () => fetchApi<PromoterProfile>("/affiliate/profile"),
    staleTime: 60 * 1000,
  });

  // ── Form State ──

  const [paymentEmail, setPaymentEmail] = useState("");
  const [paymentPhone, setPaymentPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");

  // Sync form state when profile loads
  React.useEffect(() => {
    if (profile) {
      setPaymentEmail(profile.payment_email || "");
      setPaymentPhone(profile.payment_phone || "");
      setPaymentMethod(profile.payment_method || "manual");
    }
  }, [profile]);

  // ── Update Mutation ──

  const { mutate: updateProfile, isPending: saving } = useMutation({
    mutationFn: (data: UpdateProfileData) =>
      fetchApi<PromoterProfile>("/affiliate/profile", {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["promoter", "profile"] });
      toast.success("Profile updated successfully");
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to update profile");
    },
  });

  const handleSavePayment = useCallback(() => {
    updateProfile({
      payment_email: paymentEmail || null,
      payment_phone: paymentPhone || null,
      payment_method: paymentMethod,
    });
  }, [paymentEmail, paymentPhone, paymentMethod, updateProfile]);

  // ── Copy referral link ──

  const referralLink = profile
    ? `https://ofijan.com/register?ref=${profile.promoter_code}`
    : "";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      toast.success("Link copied!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy");
    }
  };

  // ── Render ──

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-[1400px] mx-auto">
        <Skeleton className="h-8 w-48 mb-2" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2"><Card className="p-6"><Skeleton className="h-6 w-40 mb-6" /><div className="space-y-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div></Card></div>
          <Card className="p-6"><Skeleton className="h-6 w-32 mb-6" /><Skeleton className="h-40 w-full rounded-xl mb-4" /><Skeleton className="h-10 w-full" /></Card>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <AlertTriangle className="h-8 w-8 text-red-400" />
        <p className="font-bold text-slate-900">Failed to load profile</p>
        <Button onClick={() => refetch()} variant="outline" size="sm">
          <RefreshCw className="h-4 w-4 mr-2" /> Retry
        </Button>
      </div>
    );
  }

  if (!profile) return null;

  const encodedUrl = encodeURIComponent(referralLink);

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Settings className="h-6 w-6 text-[#594fb6]" />
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Settings</h1>
          </div>
          <p className="text-slate-500 font-medium text-sm mt-0.5">
            Manage your profile, payment details, and referral settings
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="border-slate-200 h-9 px-4 rounded-lg font-semibold">
          <RefreshCw className="h-4 w-4 mr-2" /> Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ── LEFT: Main Settings ── */}
        <div className="lg:col-span-2 space-y-6">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList className="bg-white border border-slate-200 rounded-xl p-1 shadow-sm overflow-x-auto">
              <TabsTrigger value="profile" className={cn(
                "rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white",
                "text-slate-600 font-semibold text-xs px-4 py-2"
              )}>
                <User className="h-3.5 w-3.5 mr-1.5" /> Profile
              </TabsTrigger>
              <TabsTrigger value="payment" className={cn(
                "rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white",
                "text-slate-600 font-semibold text-xs px-4 py-2"
              )}>
                <CreditCard className="h-3.5 w-3.5 mr-1.5" /> Payment Details
              </TabsTrigger>
            </TabsList>

            {/* TAB: Profile */}
            <TabsContent value="profile" className="space-y-6 mt-0">
              <Card>
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-2 text-base font-bold">
                    <User className="h-5 w-5 text-[#594fb6]" /> Profile Information
                  </CardTitle>
                  <CardDescription>Your basic account information</CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  {/* Name */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700">Full Name</Label>
                    <div className="flex items-center gap-2">
                      <div className="h-10 w-10 rounded-full bg-[#594fb6]/10 flex items-center justify-center text-[#594fb6] font-bold text-sm shrink-0">
                        {profile.user?.name?.charAt(0)?.toUpperCase() || "?"}
                      </div>
                      <Input value={profile.user?.name || ""} disabled
                        className="h-11 rounded-lg border-slate-200 bg-slate-50 text-slate-600" />
                    </div>
                    <p className="text-[10px] text-slate-400">Name is managed in your main account settings</p>
                  </div>

                  {/* Email */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700">Email Address</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input value={profile.user?.email || ""} disabled
                        className="pl-10 h-11 rounded-lg border-slate-200 bg-slate-50 text-slate-600" />
                    </div>
                  </div>

                  {/* Account Status */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700">Account Status</Label>
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50">
                      <Badge variant="outline" className={cn(
                        "text-[10px] font-semibold px-3 py-1",
                        STATUS_STYLES[profile.status] || "bg-slate-50 text-slate-600"
                      )}>
                        {profile.status?.charAt(0).toUpperCase() + profile.status?.slice(1)}
                      </Badge>
                      <div className="flex items-center gap-4 text-xs text-slate-500">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          Joined {new Date(profile.created_at).toLocaleDateString()}
                        </span>
                        {profile.approved_at && (
                          <span className="flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                            Approved {new Date(profile.approved_at).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Referral Code (read-only) */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700">Referral Code</Label>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 relative">
                        <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#594fb6]" />
                        <code className="flex h-11 w-full rounded-lg border border-slate-200 bg-slate-50 pl-10 pr-3 items-center text-sm font-mono text-[#594fb6] font-bold">
                          {profile.promoter_code}
                        </code>
                      </div>
                      <Button variant="outline" size="icon" className="h-11 w-11 rounded-lg border-slate-200 shrink-0"
                        onClick={handleCopy} title="Copy referral link">
                        {copied
                          ? <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                          : <Copy className="h-4 w-4 text-slate-400" />
                        }
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Wallet Summary */}
              {profile.wallet && (
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="flex items-center gap-2 text-base font-bold">
                      <Banknote className="h-5 w-5 text-[#594fb6]" /> Wallet Summary
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-3 gap-4">
                      <div className="p-3 rounded-lg bg-emerald-50 text-center">
                        <p className="text-xs text-slate-500 font-medium">Approved</p>
                        <p className="text-lg font-extrabold text-emerald-600 mt-1">
                          {fmtCurr(profile.wallet.balance_approved)}
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-amber-50 text-center">
                        <p className="text-xs text-slate-500 font-medium">Pending</p>
                        <p className="text-lg font-extrabold text-amber-600 mt-1">
                          {fmtCurr(profile.wallet.balance_pending)}
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-blue-50 text-center">
                        <p className="text-xs text-slate-500 font-medium">Paid</p>
                        <p className="text-lg font-extrabold text-blue-600 mt-1">
                          {fmtCurr(profile.wallet.balance_paid)}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* TAB: Payment Details */}
            <TabsContent value="payment" className="space-y-6 mt-0">
              <Card>
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-2 text-base font-bold">
                    <CreditCard className="h-5 w-5 text-[#594fb6]" /> Payment Details
                  </CardTitle>
                  <CardDescription>
                    Configure how you receive commission payouts
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  {/* Payment Method */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700">Payment Method</Label>
                    <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                      <SelectTrigger className="h-11 rounded-lg border-slate-200">
                        <SelectValue placeholder="Select payment method" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="bank">Bank Transfer</SelectItem>
                        <SelectItem value="cbe">CBE (Commercial Bank of Ethiopia)</SelectItem>
                        <SelectItem value="telebirr">TeleBirr</SelectItem>
                        <SelectItem value="manual">Manual</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Payment Email */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700">Payment Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        type="email"
                        value={paymentEmail}
                        onChange={(e) => setPaymentEmail(e.target.value)}
                        placeholder="payouts@example.com"
                        className="pl-10 h-11 rounded-lg border-slate-200"
                      />
                    </div>
                    <p className="text-[10px] text-slate-400">Email for payment notifications and receipts</p>
                  </div>

                  {/* Payment Phone */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700">Payment Phone</Label>
                    <div className="relative">
                      <Smartphone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        type="tel"
                        value={paymentPhone}
                        onChange={(e) => setPaymentPhone(e.target.value)}
                        placeholder="+251 9XX XXX XXX"
                        className="pl-10 h-11 rounded-lg border-slate-200"
                      />
                    </div>
                    <p className="text-[10px] text-slate-400">Phone number for mobile money transfers</p>
                  </div>

                  {/* Info Card */}
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-100 flex items-start gap-3">
                    <Shield className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-amber-800">Payment Information</p>
                      <p className="text-xs text-amber-700 mt-0.5">
                        Your payment details are securely stored and will be used for all future payouts.
                        Commission payouts are processed after approval by the admin team.
                      </p>
                    </div>
                  </div>

                  <Separator className="bg-slate-100" />

                  {/* Save button */}
                  <div className="flex justify-end">
                    <Button
                      onClick={handleSavePayment}
                      disabled={saving}
                      className="bg-[#594fb6] hover:bg-[#4a41a0] text-white rounded-lg h-11 px-6 font-bold border-none"
                    >
                      {saving ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : (
                        <Save className="h-4 w-4 mr-2" />
                      )}
                      Save Payment Details
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>

        {/* ── RIGHT: Sidebar Card ── */}
        <div className="space-y-6">
          {/* Referral Code & QR */}
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2 text-base font-bold">
                <QrCode className="h-5 w-5 text-[#594fb6]" /> Your Referral Code
              </CardTitle>
              <CardDescription>Share this code or QR to earn commissions</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* QR Code */}
              <div className="flex justify-center">
                <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodedUrl}`}
                    alt={`QR code for referral code ${profile.promoter_code}`}
                    className="w-[160px] h-[160px]"
                    width={160}
                    height={160}
                  />
                </div>
              </div>

              {/* Referral Code Badge */}
              <div className="text-center">
                <Badge variant="outline" className="bg-[#594fb6]/5 text-[#594fb6] border-[#594fb6]/20 text-sm font-bold px-4 py-1.5">
                  {profile.promoter_code}
                </Badge>
              </div>

              {/* Copy Link */}
              <Button
                variant="outline"
                className="w-full h-11 rounded-lg border-slate-200 font-semibold"
                onClick={handleCopy}
              >
                {copied ? (
                  <CheckCircle2 className="h-4 w-4 mr-2 text-emerald-500" />
                ) : (
                  <Copy className="h-4 w-4 mr-2" />
                )}
                {copied ? "Copied!" : "Copy Referral Link"}
              </Button>

              {/* Share Buttons */}
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="flex-1 h-9 rounded-lg text-xs border-slate-200" asChild>
                  <a href={`https://telegram.me/share/url?url=${encodedUrl}&text=Join%20Ofijan%20using%20my%20referral%20code%20${profile.promoter_code}!`}
                    target="_blank" rel="noopener noreferrer">
                    <Send className="h-3.5 w-3.5 mr-1.5 text-blue-500" /> Telegram
                  </a>
                </Button>
                <Button variant="outline" size="sm" className="flex-1 h-9 rounded-lg text-xs border-slate-200" asChild>
                  <a href={`https://wa.me/?text=${encodedUrl}`}
                    target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="h-3.5 w-3.5 mr-1.5 text-emerald-500" /> WhatsApp
                  </a>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Quick Stats */}
          {profile.wallet && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm font-bold">
                  <Users className="h-4 w-4 text-[#594fb6]" /> Quick Stats
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between p-2 rounded-lg bg-slate-50">
                  <span className="text-slate-600">Referral Code</span>
                  <span className="font-bold text-[#594fb6]">{profile.promoter_code}</span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-slate-50">
                  <span className="text-slate-600">Status</span>
                  <Badge variant="outline" className={cn(
                    "text-[10px] font-semibold",
                    STATUS_STYLES[profile.status] || "bg-slate-50 text-slate-600"
                  )}>
                    {profile.status?.charAt(0).toUpperCase() + profile.status?.slice(1)}
                  </Badge>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-slate-50">
                  <span className="text-slate-600">Approved Balance</span>
                  <span className="font-bold text-emerald-600">{fmtCurr(profile.wallet.balance_approved)}</span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-slate-50">
                  <span className="text-slate-600">Member Since</span>
                  <span className="font-bold text-slate-700">
                    {new Date(profile.created_at).toLocaleDateString()}
                  </span>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
