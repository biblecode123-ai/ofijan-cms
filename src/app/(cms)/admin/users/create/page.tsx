"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { userApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { 
  Loader2, ArrowLeft, UserPlus, Shield, FileKey, 
  ChevronRight, User, GraduationCap, RefreshCw, 
  Copy, Check, Lock, RotateCcw, Info
} from "lucide-react";
import { cn } from "@/lib/utils";
import { validate } from "@/lib/security";

export default function CreateUserPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    password_confirmation: "",
    role: "encoder" as "admin" | "encoder" | "teacher",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const [isPasswordReadOnly, setIsPasswordReadOnly] = useState(true);

  // Auto-generate password on mount
  useEffect(() => {
    generatePassword();
  }, []);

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
    } else {
      const passwordValidation = validate.password(formData.password);
      if (!passwordValidation.valid) {
        newErrors.password = passwordValidation.error || "Password must contain uppercase, lowercase, number, and special character";
      }
    }

    if (formData.password !== formData.password_confirmation) {
      newErrors.password_confirmation = "Passwords do not match";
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
      };
      
      await userApi.create(payload);
      toast.success("Account created successfully!");
      router.push("/admin/users");
    } catch (err: any) {
      console.error("[UserCreate] Error:", err);
      toast.error(err.message || "Failed to create user account");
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
        role: "encoder",
      });
      setErrors({});
      generatePassword();
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const generatePassword = () => {
    const length = 14;
    const charset = {
      upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
      lower: "abcdefghijklmnopqrstuvwxyz",
      number: "0123456789",
      symbol: "!@#$%^&*()_+-=[]{}|;:<>?/~"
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
            onClick={() => router.push("/admin/users")}
            className="rounded-2xl hover:bg-slate-100"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-500 uppercase tracking-widest mb-1">
              <Shield className="h-3 w-3" />
              User Management
              <ChevronRight className="h-3 w-3" />
              Create New Account
            </div>
            <h1 className="text-3xl font-extrabold text-slate-900">
              User Creation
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
                <div className="p-2.5 rounded-2xl bg-indigo-50 text-indigo-600">
                    <User className="h-6 w-6" />
                </div>
                <CardTitle className="text-xl font-bold text-slate-900">Profile Details</CardTitle>
              </div>
              <CardDescription>Enter the basic identification for the new user.</CardDescription>
            </CardHeader>
            <CardContent className="p-8 space-y-6">
              <div className="grid gap-3">
                <Label htmlFor="name" className="text-sm font-bold text-slate-700 ml-1">Full Name</Label>
                <Input
                  id="name"
                  placeholder="e.g. John Doe"
                  value={formData.name}
                  onChange={(e) => handleInputChange("name", e.target.value)}
                  className={cn("rounded-2xl h-14 border-slate-200 focus:ring-indigo-500 text-lg", errors.name && "border-red-500")}
                />
                {errors.name && <p className="text-xs text-red-500 ml-1 font-medium">{errors.name}</p>}
              </div>

              <div className="grid gap-3">
                <Label htmlFor="email" className="text-sm font-bold text-slate-700 ml-1">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="john@ofijan.com"
                  value={formData.email}
                  onChange={(e) => handleInputChange("email", e.target.value)}
                  className={cn("rounded-2xl h-14 border-slate-200 focus:ring-indigo-500 text-lg", errors.email && "border-red-500")}
                />
                {errors.email && <p className="text-xs text-red-500 ml-1 font-medium">{errors.email}</p>}
              </div>
            </CardContent>
          </Card>

          {/* Section 2: System Role Selection */}
          <Card className="border-none shadow-xl shadow-slate-200/50 rounded-[2.5rem] overflow-hidden bg-white">
            <CardHeader className="border-b border-slate-50 py-8 px-8">
              <div className="flex items-center gap-3 mb-1">
                <div className="p-2.5 rounded-2xl bg-amber-50 text-amber-600">
                    <Shield className="h-6 w-6" />
                </div>
                <CardTitle className="text-xl font-bold text-slate-900">System Role Selection</CardTitle>
              </div>
              <CardDescription>Select the appropriate access level for this user.</CardDescription>
            </CardHeader>
            <CardContent className="p-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  { id: "admin", label: "Administrator", desc: "Full system control", icon: Shield, color: "indigo" },
                  { id: "teacher", label: "Teacher", desc: "Manage courses and students", icon: GraduationCap, color: "emerald" },
                  { id: "encoder", label: "Encoder", desc: "Data entry and management", icon: FileKey, color: "violet" },
                ].map((role) => (
                  <label key={role.id} className={cn(
                    "relative flex flex-col gap-4 p-6 rounded-[2rem] border-2 transition-all cursor-pointer group",
                    formData.role === role.id 
                      ? `border-${role.color}-500 bg-${role.color}-50/30` 
                      : "border-slate-100 hover:border-slate-200 hover:bg-slate-50/50"
                  )}>
                    <input 
                      type="radio" 
                      name="role" 
                      value={role.id} 
                      checked={formData.role === role.id} 
                      onChange={(e) => handleInputChange("role", e.target.value as any)} 
                      className="sr-only" 
                    />
                    <div className={cn(
                      "h-12 w-12 rounded-2xl flex items-center justify-center transition-all duration-300",
                      formData.role === role.id 
                        ? `bg-${role.color}-500 text-white shadow-lg` 
                        : "bg-slate-100 text-slate-400 group-hover:scale-110"
                    )}>
                      <role.icon className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900">{role.label}</p>
                      <p className="text-[11px] text-slate-500 leading-tight mt-1">{role.desc}</p>
                    </div>
                    {formData.role === role.id && (
                      <div className={cn("absolute top-4 right-4 h-5 w-5 rounded-full flex items-center justify-center", `bg-${role.color}-500 text-white`)}>
                        <Check className="h-3 w-3 stroke-[4]" />
                      </div>
                    )}
                  </label>
                ))}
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
                    className="h-8 text-indigo-600 hover:bg-indigo-50 font-bold"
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
                  Auto-generated for maximum security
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
                  className="w-full h-14 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-200 border-none font-bold"
                >
                  {loading ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <UserPlus className="h-5 w-5 mr-2" />}
                  Create Account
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
          <div className="p-8 rounded-[2.5rem] bg-indigo-600 text-white space-y-4">
            <h4 className="font-bold text-lg">Quick Tip</h4>
            <p className="text-indigo-100 text-sm leading-relaxed">
              Passwords are automatically synchronized. Click <strong>Auto Generate</strong> to create a new one instantly.
            </p>
            <div className="pt-2">
              <div className="flex items-center gap-2 text-xs font-bold bg-white/10 p-3 rounded-2xl">
                <Lock className="h-4 w-4" />
                Complexity: 14 Chars (Strong)
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
