"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { userApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, ArrowLeft, UserPlus, Shield, FileKey, ChevronRight, User, GraduationCap, RefreshCw, Copy, Check } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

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
  const [generatedPassword, setGeneratedPassword] = useState("");
  const [copied, setCopied] = useState(false);

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) newErrors.name = "Name is required";
    if (!formData.email.trim()) {
      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = "Invalid email address";
    }
    if (!formData.password) newErrors.password = "Password is required";
    else if (formData.password.length < 8) newErrors.password = "Minimum 8 characters";
    if (formData.password !== formData.password_confirmation) newErrors.password_confirmation = "Passwords do not match";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const roleMap: Record<string, number> = { admin: 1, teacher: 2, encoder: 3 };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      setLoading(true);
      // Prepare payload matching backend expectations
      const payload: any = {
        name: formData.name,
        email: formData.email,
        password: formData.password,
        password_confirmation: formData.password_confirmation,
        role: formData.role,
        // Some backends expect a numeric role_id; include it as fallback
        role_id: roleMap[formData.role] ?? undefined,
      };
      
      console.log("[UserCreate] Creating user with payload:", payload);
      
      await userApi.create(payload);
      toast.success("Account created successfully!");
      router.push("/admin/users");
    } catch (err: any) {
      // Show detailed validation errors when status 422 is returned
      console.error("[UserCreate] Error creating user:", err);
      console.error("[UserCreate] Error details:", {
        message: err.message,
        status: err.status,
        statusText: err.statusText,
        errors: err.errors
      });
      
      let errorMsg = err.message || "Failed to create user";
      if (err.status === 422) {
        errorMsg = `Validation failed: ${err.message}`;
      } else if (err.status === 500) {
        errorMsg = "Server error (500): Please check backend logs";
      }
      
      toast.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  // Generate a strong random password
  const generatePassword = () => {
    const length = 12;
    const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
    let password = "";
    for (let i = 0; i < length; i++) {
      password += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    setGeneratedPassword(password);
    setFormData((prev) => ({ 
      ...prev, 
      password: password,
      password_confirmation: password 
    }));
    // Clear any password-related errors
    setErrors((prev) => ({ ...prev, password: "", password_confirmation: "" }));
    toast.success("Password auto-generated!");
  };

  // Copy password to clipboard
  const copyPassword = () => {
    if (generatedPassword) {
      navigator.clipboard.writeText(generatedPassword);
      setCopied(true);
      toast.success("Password copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div suppressHydrationWarning className="max-w-4xl mx-auto space-y-8 p-4 md:p-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Premium Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/40 dark:bg-slate-900/40 backdrop-blur-md p-6 rounded-3xl border border-white/20 shadow-xl shadow-indigo-500/5">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.push("/admin/users")}
            className="rounded-2xl hover:bg-white/60 dark:hover:bg-slate-800/60"
          >
            {typeof window !== "undefined" && <ArrowLeft className="h-5 w-5" />}
          </Button>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-500 uppercase tracking-widest mb-1">
              {typeof window !== "undefined" && <Shield className="h-3 w-3" />}
              User Management
              {typeof window !== "undefined" && <ChevronRight className="h-3 w-3" />}
              Accounts
            </div>
            <h1 className="text-3xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-violet-600 dark:from-indigo-400 dark:to-violet-400">
              Create New Account
            </h1>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <Card className="border-none shadow-2xl shadow-slate-200/50 dark:shadow-none bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-8 px-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                    <User className="h-6 w-6" />
                </div>
                <CardTitle className="text-2xl font-bold text-slate-900 dark:text-slate-50">Profile Details</CardTitle>
              </div>
              <CardDescription className="text-slate-500 dark:text-slate-400">Basic identification for the new staff member.</CardDescription>
            </CardHeader>
            <CardContent className="p-8 space-y-6">
              <div className="grid gap-3">
                <Label htmlFor="name" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Full Name</Label>
                <Input
                  id="name"
                  placeholder="e.g. John Doe"
                  value={formData.name}
                  onChange={(e) => handleInputChange("name", e.target.value)}
                  className={cn("rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-lg focus:ring-indigo-500 transition-all", errors.name && "border-red-500")}
                />
                {errors.name && <p className="text-xs text-red-500 ml-1">{errors.name}</p>}
              </div>

              <div className="grid gap-3">
                <Label htmlFor="email" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="john@ofijan.com"
                  value={formData.email}
                  onChange={(e) => handleInputChange("email", e.target.value)}
                  className={cn("rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-lg focus:ring-indigo-500 transition-all", errors.email && "border-red-500")}
                />
                {errors.email && <p className="text-xs text-red-500 ml-1">{errors.email}</p>}
              </div>

              <div className="grid gap-3 pt-4">
                <Label className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">System Role</Label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className={cn(
                    "relative flex items-center gap-4 p-6 rounded-3xl border-2 transition-all cursor-pointer hover:bg-indigo-50/50 dark:hover:bg-indigo-900/10",
                    formData.role === "admin" ? "border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/20" : "border-slate-100 dark:border-slate-800"
                  )}>
                    <input type="radio" name="role" value="admin" checked={formData.role === "admin"} onChange={(e) => handleInputChange("role", e.target.value)} className="sr-only" />
                    <div className={cn("p-3 rounded-2xl", formData.role === "admin" ? "bg-indigo-500 text-white shadow-lg shadow-indigo-500/30" : "bg-slate-100 dark:bg-slate-800 text-slate-400")}>
                      <Shield className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 dark:text-slate-50">Administrator</p>
                      <p className="text-[10px] text-slate-500">Full system control</p>
                    </div>
                  </label>

                  <label className={cn(
                    "relative flex items-center gap-4 p-6 rounded-3xl border-2 transition-all cursor-pointer hover:bg-emerald-50/50 dark:hover:bg-emerald-900/10",
                    formData.role === "teacher" ? "border-emerald-500 bg-emerald-50/50 dark:bg-emerald-900/20" : "border-slate-100 dark:border-slate-800"
                  )}>
                    <input type="radio" name="role" value="teacher" checked={formData.role === "teacher"} onChange={(e) => handleInputChange("role", e.target.value)} className="sr-only" />
                    <div className={cn("p-3 rounded-2xl", formData.role === "teacher" ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/30" : "bg-slate-100 dark:bg-slate-800 text-slate-400")}>
                      <GraduationCap className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 dark:text-slate-50">Teacher</p>
                      <p className="text-[10px] text-slate-500">Manage courses/students</p>
                    </div>
                  </label>

                  <label className={cn(
                    "relative flex items-center gap-4 p-6 rounded-3xl border-2 transition-all cursor-pointer hover:bg-violet-50/50 dark:hover:bg-violet-900/10",
                    formData.role === "encoder" ? "border-violet-500 bg-violet-50/50 dark:bg-violet-900/20" : "border-slate-100 dark:border-slate-800"
                  )}>
                    <input type="radio" name="role" value="encoder" checked={formData.role === "encoder"} onChange={(e) => handleInputChange("role", e.target.value)} className="sr-only" />
                    <div className={cn("p-3 rounded-2xl", formData.role === "encoder" ? "bg-violet-500 text-white shadow-lg shadow-violet-500/30" : "bg-slate-100 dark:bg-slate-800 text-slate-400")}>
                      <FileKey className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 dark:text-slate-50">Encoder</p>
                      <p className="text-[10px] text-slate-500">Data & content entry</p>
                    </div>
                  </label>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-8">
          <Card className="border-none shadow-2xl shadow-slate-200/50 dark:shadow-none bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-8 px-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                    <Shield className="h-6 w-6" />
                </div>
                <CardTitle className="text-2xl font-bold text-slate-900 dark:text-slate-50">Security</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-8 space-y-6">
<div className="grid gap-3">
                 <div className="flex items-center justify-between">
                   <Label htmlFor="password" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Password</Label>
                   <Button
                     type="button"
                     variant="outline"
                     size="sm"
                     onClick={generatePassword}
                     className="h-8 px-3 text-xs font-medium rounded-xl border-purple-200 hover:bg-purple-50 hover:text-[#594fb6] transition-all"
                   >
                     <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                     Auto Generate
                   </Button>
                 </div>
                 <div className="relative">
                   <Input
                     id="password"
                     type="text"
                     placeholder="Click 'Auto Generate' to create password"
                     value={formData.password}
                     onChange={(e) => handleInputChange("password", e.target.value)}
                     autoComplete="new-password"
                     className={cn("rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 focus:ring-[#594fb6] transition-all pr-24", errors.password && "border-red-500")}
                   />
                   {generatedPassword && (
                     <Button
                       type="button"
                       variant="ghost"
                       size="sm"
                       onClick={copyPassword}
                       className="absolute right-2 top-1/2 -translate-y-1/2 h-10 px-3 text-xs rounded-xl hover:bg-purple-50"
                     >
                       {copied ? (
                         <Check className="h-4 w-4 text-green-600" />
                       ) : (
                         <Copy className="h-4 w-4 text-[#594fb6]" />
                       )}
                       <span className="ml-1.5">{copied ? "Copied!" : "Copy"}</span>
                     </Button>
                   )}
                 </div>
                 {errors.password && <p className="text-xs text-red-500 ml-1">{errors.password}</p>}
               </div>

               <div className="grid gap-3">
                 <Label htmlFor="password_confirmation" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Confirm Password</Label>
                 <Input
                   id="password_confirmation"
                   type="text"
                   placeholder="Matches generated password"
                   value={formData.password_confirmation}
                   onChange={(e) => handleInputChange("password_confirmation", e.target.value)}
                   autoComplete="new-password"
                   className={cn("rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 focus:ring-[#594fb6] transition-all", errors.password_confirmation && "border-red-500")}
                 />
                 {errors.password_confirmation && <p className="text-xs text-red-500 ml-1">{errors.password_confirmation}</p>}
               </div>

               {generatedPassword && (
                 <div className="p-4 rounded-2xl bg-purple-50 border border-purple-100">
                   <p className="text-xs text-purple-700 font-medium">
                     <span className="font-bold">Generated Password:</span> {generatedPassword}
                   </p>
                   <p className="text-[10px] text-purple-500 mt-1">
                     Make sure to copy this password. It will be required for the user to log in.
                   </p>
                 </div>
               )}

              <div className="pt-4">
                <Button 
                  onClick={handleSubmit}
                  disabled={loading}
                  className="w-full h-14 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white shadow-lg shadow-indigo-500/25 border-none font-bold"
                >
                  {loading ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <UserPlus className="h-5 w-5 mr-2" />}
                  Create Account
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
}
