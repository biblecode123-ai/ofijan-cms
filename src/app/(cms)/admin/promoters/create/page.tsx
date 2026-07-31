"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { adminPromoterApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { 
  Loader2, ArrowLeft, UserPlus, Gift,
  ChevronRight, User, RefreshCw, 
  Copy, Check, Lock, RotateCcw, Info, Shield,
  Hash, BadgePercent, Link2, Star,
  DollarSign, TrendingUp, GraduationCap
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function CreatePromoterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    password_confirmation: "",
    role: "promoter" as const,
    commission_rate: 10,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const [isPasswordReadOnly, setIsPasswordReadOnly] = useState(true);

  // Generate password on mount
  useEffect(() => {
    generatePassword();
  }, []);

  // Preview code — matches the backend format (8 uppercase random chars)
  const previewCode = "••••••••";

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) newErrors.name = "Full Name is required";
    if (!formData.email.trim()) {
      newErrors.email = "Email Address is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = "Invalid email address";
    }
    
    if (!formData.password) {
      newErrors.password = "Password is required";
    } else if (formData.password.length < 10) {
      newErrors.password = "Password must be at least 10 characters";
    }

    if (formData.password !== formData.password_confirmation) {
      newErrors.password_confirmation = "Passwords do not match";
    }

    if (formData.commission_rate < 0 || formData.commission_rate > 100) {
      newErrors.commission_rate = "Commission rate must be between 0% and 100%";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) {
      toast.error("Please fix the errors in the form.");
      return;
    }

    try {
      setLoading(true);
      const payload = {
        name: formData.name,
        email: formData.email,
        password: formData.password,
        password_confirmation: formData.password_confirmation,
        role: formData.role,
        commission_rate: formData.commission_rate,
        // Force password change on first login
        must_change_password: true,
      };
      
      await adminPromoterApi.createPromoter(payload);
      toast.success("Promoter account created successfully!");
      router.push("/admin/promoters");
    } catch (err: any) {
      console.error("[PromoterCreate] Error:", err);
      toast.error(err.message || "Failed to create promoter account");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    if (confirm("Are you sure you want to clear the form?")) {
      setFormData({
        name: "",
        email: "",
        password: "",
        password_confirmation: "",
        role: "promoter",
        commission_rate: 10,
      });
      setErrors({});
      generatePassword();
    }
  };

  const handleInputChange = (field: string, value: string | number) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const generatePassword = () => {
    const length = 14;
    const charset = {
      upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
      lower: "abcdefghijklmnopqrstuvwxyz",
      number: "0123456789",
      symbol: "@$!%*?&"
    };
    
    let password = "";
    // Ensure at least one of each type
    password += charset.upper.charAt(Math.floor(Math.random() * charset.upper.length));
    password += charset.lower.charAt(Math.floor(Math.random() * charset.lower.length));
    password += charset.number.charAt(Math.floor(Math.random() * charset.number.length));
    password += charset.symbol.charAt(Math.floor(Math.random() * charset.symbol.length));
    
    const allChars = Object.values(charset).join("");
    for (let i = 0; i < length - 4; i++) {
      password += allChars.charAt(Math.floor(Math.random() * allChars.length));
    }
    
    // Shuffle the password
    password = password.split('').sort(() => 0.5 - Math.random()).join('');
    
    setFormData((prev) => ({ 
      ...prev, 
      password: password,
      password_confirmation: password 
    }));
    setErrors((prev) => ({ ...prev, password: "", password_confirmation: "" }));
  };

  const copyPassword = () => {
    if (formData.password) {
      navigator.clipboard.writeText(formData.password);
      setCopied(true);
      toast.success("Password copied!");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 p-4 md:p-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.push("/admin/promoters")}
            className="rounded-2xl hover:bg-emerald-50"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-500 uppercase tracking-widest mb-1">
              <Gift className="h-3 w-3" />
              Promoter Management
              <ChevronRight className="h-3 w-3" />
              Create New Promoter
            </div>
            <h1 className="text-3xl font-extrabold text-slate-900">
              Promoter Creation
            </h1>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Side: Form Sections */}
        <div className="lg:col-span-8 space-y-8">
          {/* Section 1: Profile Details */}
          <Card className="border-none shadow-xl shadow-slate-200/50 rounded-[2.5rem] overflow-hidden bg-white">
            <CardHeader className="border-b border-slate-50 py-8 px-8">
              <div className="flex items-center gap-3 mb-1">
                <div className="p-2.5 rounded-2xl bg-emerald-50 text-emerald-600">
                    <User className="h-6 w-6" />
                </div>
                <CardTitle className="text-xl font-bold text-slate-900">Profile Details</CardTitle>
              </div>
              <CardDescription>Enter the basic identification for the new promoter.</CardDescription>
            </CardHeader>
            <CardContent className="p-8 space-y-6">
              <div className="grid gap-3">
                <Label htmlFor="name" className="text-sm font-bold text-slate-700 ml-1">Full Name</Label>
                <Input
                  id="name"
                  placeholder="e.g. Abebe Kebede"
                  value={formData.name}
                  onChange={(e) => handleInputChange("name", e.target.value)}
                  className={cn("rounded-2xl h-14 border-slate-200 focus:ring-emerald-500 text-lg", errors.name && "border-red-500")}
                />
                {errors.name && <p className="text-xs text-red-500 ml-1 font-medium">{errors.name}</p>}
              </div>

              <div className="grid gap-3">
                <Label htmlFor="email" className="text-sm font-bold text-slate-700 ml-1">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="promoter@ofijan.com"
                  value={formData.email}
                  onChange={(e) => handleInputChange("email", e.target.value)}
                  className={cn("rounded-2xl h-14 border-slate-200 focus:ring-emerald-500 text-lg", errors.email && "border-red-500")}
                />
                {errors.email && <p className="text-xs text-red-500 ml-1 font-medium">{errors.email}</p>}
              </div>
            </CardContent>
          </Card>

          {/* Section 2: Promoter Configuration */}
          <Card className="border-none shadow-xl shadow-slate-200/50 rounded-[2.5rem] overflow-hidden bg-white">
            <CardHeader className="border-b border-slate-50 py-8 px-8">
              <div className="flex items-center gap-3 mb-1">
                <div className="p-2.5 rounded-2xl bg-amber-50 text-amber-600">
                    <Gift className="h-6 w-6" />
                </div>
                <CardTitle className="text-xl font-bold text-slate-900">Promoter Configuration</CardTitle>
              </div>
              <CardDescription>Configure the promoter role, commission rate, and preview the auto-generated referral code.</CardDescription>
            </CardHeader>
            <CardContent className="p-8 space-y-8">
              {/* Role Badge (locked) */}
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-emerald-50/50 border border-emerald-100">
                <div className="p-3 rounded-xl bg-emerald-100 text-emerald-600 shrink-0">
                  <Shield className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-emerald-700">Promoter Role</span>
                    <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-200 text-emerald-800 rounded-full uppercase tracking-wider">locked</span>
                  </div>
                  <p className="text-xs text-emerald-600 mt-0.5">
                    This account will be created with the promoter role and full referral management capabilities.
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-emerald-600 bg-white px-3 py-1.5 rounded-xl border border-emerald-200">
                  <UserPlus className="h-3.5 w-3.5" />
                  <span className="text-xs font-bold">promoter</span>
                </div>
              </div>

              {/* Commission Rate */}
              <div className="grid gap-3">
                <div className="flex items-center justify-between">
                  <Label htmlFor="commission_rate" className="text-sm font-bold text-slate-700 ml-1">Commission Rate</Label>
                  <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">
                    {formData.commission_rate}% rate
                  </span>
                </div>
                <div className="relative">
                  <Input
                    id="commission_rate"
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    placeholder="10"
                    value={formData.commission_rate}
                    onChange={(e) => handleInputChange("commission_rate", parseFloat(e.target.value) || 0)}
                    className={cn(
                      "rounded-2xl h-14 border-slate-200 focus:ring-emerald-500 text-lg font-bold text-center tracking-wider",
                      errors.commission_rate && "border-red-500"
                    )}
                  />
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">
                    %
                  </div>
                </div>
                {errors.commission_rate && <p className="text-xs text-red-500 ml-1 font-medium">{errors.commission_rate}</p>}
                <p className="text-[10px] text-slate-500 flex items-center gap-1.5 ml-1">
                  <Info className="h-3 w-3" />
                  Percentage of referred user payments the promoter earns. Default is 10%.
                </p>

                {/* Revenue preview */}
                <div className="mt-2 p-4 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-100">
                  <div className="flex items-center gap-2 mb-2">
                    <DollarSign className="h-4 w-4 text-amber-600" />
                    <span className="text-xs font-bold text-amber-700 uppercase tracking-wider">Revenue Preview</span>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <p className="text-[10px] text-amber-600 font-medium">Per 100 ETB</p>
                      <p className="text-lg font-extrabold text-slate-900">
                        {(formData.commission_rate * 1).toFixed(1)} ETB
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-amber-600 font-medium">Per 200 ETB</p>
                      <p className="text-lg font-extrabold text-slate-900">
                        {(formData.commission_rate * 2).toFixed(1)} ETB
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-amber-600 font-medium">Per 500 ETB</p>
                      <p className="text-lg font-extrabold text-slate-900">
                        {(formData.commission_rate * 5).toFixed(1)} ETB
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Promoter Code Preview */}
              <div className="grid gap-3">
                <Label className="text-sm font-bold text-slate-700 ml-1">Promoter Code <span className="text-xs text-slate-400 font-normal">(auto-generated server-side)</span></Label>
                <div className="relative">
                  <div className={cn(
                    "rounded-2xl h-14 bg-gradient-to-r from-purple-50 to-purple-100/50 border-2 border-purple-200 border-dashed",
                    "flex items-center justify-center font-mono text-lg tracking-[0.3em] font-bold text-purple-500"
                  )}>
                    <Lock className="h-4 w-4 text-purple-400 mr-2" />
                    {previewCode}
                    <Lock className="h-4 w-4 text-purple-400 ml-2" />
                  </div>
                </div>
                <p className="text-[10px] text-slate-500 flex items-center gap-1.5 ml-1">
                  <Hash className="h-3 w-3" />
                  A unique 8-character alphanumeric code will be generated on the server upon creation.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Side: Security & Actions */}
        <div className="lg:col-span-4 space-y-8">
          {/* Section 3: Security */}
          <Card className="border-none shadow-xl shadow-slate-200/50 rounded-[2.5rem] overflow-hidden bg-white">
            <CardHeader className="border-b border-slate-50 py-8 px-8">
              <div className="flex items-center gap-3 mb-1">
                <div className="p-2.5 rounded-2xl bg-rose-50 text-rose-600">
                    <Lock className="h-6 w-6" />
                </div>
                <CardTitle className="text-xl font-bold text-slate-900">Security</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-8 space-y-6">
              <div className="grid gap-3">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-bold text-slate-700 ml-1">Access Password</Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={generatePassword}
                    className="h-8 text-emerald-600 hover:bg-emerald-50 font-bold"
                  >
                    <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                    Regenerate
                  </Button>
                </div>
                
                <div className="relative group">
                  <Input
                    type={isPasswordReadOnly ? "text" : "text"}
                    value={formData.password}
                    readOnly={isPasswordReadOnly}
                    className={cn(
                      "rounded-2xl h-14 bg-slate-50/50 border-slate-200 font-mono text-center tracking-wider",
                      errors.password && "border-red-500"
                    )}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={copyPassword}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4 text-slate-400" />}
                  </Button>
                </div>
                <p className="text-[10px] text-slate-500 flex items-center gap-1.5 ml-1">
                  <Info className="h-3 w-3" />
                  Auto-generated for maximum security. Share with the promoter securely.
                </p>
              </div>

              <div className="grid gap-3">
                <Label className="text-sm font-bold text-slate-700 ml-1">Confirm Password</Label>
                <Input
                  type="text"
                  value={formData.password_confirmation}
                  readOnly
                  className="rounded-2xl h-14 bg-slate-50/50 border-slate-200 font-mono text-center tracking-wider opacity-60"
                />
              </div>

              <div className="pt-4 space-y-3">
                <Button 
                  onClick={handleSubmit}
                  disabled={loading}
                  className="w-full h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-200 border-none font-bold"
                >
                  {loading ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <Gift className="h-5 w-5 mr-2" />}
                  {loading ? "Creating..." : "Create Promoter"}
                </Button>
                
                <Button 
                  variant="ghost"
                  onClick={handleReset}
                  disabled={loading}
                  className="w-full h-12 rounded-2xl text-slate-500 font-bold hover:bg-slate-100"
                >
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Reset Form
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Quick Guide Card */}
          <div className="p-8 rounded-[2.5rem] bg-gradient-to-br from-emerald-600 to-emerald-700 text-white space-y-4 shadow-xl shadow-emerald-200/50">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-xl bg-white/10">
                <Star className="h-5 w-5" />
              </div>
              <h4 className="font-bold text-lg">Promoter Benefits</h4>
            </div>
            <ul className="space-y-3">
              <li className="flex items-start gap-2 text-sm text-emerald-100">
                <Link2 className="h-4 w-4 mt-0.5 shrink-0" />
                <span>Share unique referral links on social media</span>
              </li>
              <li className="flex items-start gap-2 text-sm text-emerald-100">
                <TrendingUp className="h-4 w-4 mt-0.5 shrink-0" />
                <span>Track registrations, conversions & revenue</span>
              </li>
              <li className="flex items-start gap-2 text-sm text-emerald-100">
                <BadgePercent className="h-4 w-4 mt-0.5 shrink-0" />
                <span>Earn <strong className="text-white">{formData.commission_rate}%</strong> commission on each referred payment</span>
              </li>
              <li className="flex items-start gap-2 text-sm text-emerald-100">
                <DollarSign className="h-4 w-4 mt-0.5 shrink-0" />
                <span>Withdraw earnings via bank or mobile money</span>
              </li>
            </ul>
            <div className="pt-2">
              <div className="flex items-center gap-2 text-xs font-bold bg-white/10 p-3 rounded-2xl">
                <GraduationCap className="h-4 w-4" />
                Refer students. Earn commissions. Grow Ofijan.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
