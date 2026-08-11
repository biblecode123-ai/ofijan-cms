"use client";

import React, { useState, useEffect, memo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore, hasPasswordChanged } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { GraduationCap, Loader2, Eye, EyeOff } from "lucide-react";
import { validate, rateLimiters, sanitize } from "@/lib/security";
import { getRobustRoleSlug } from "@/lib/utils";
import { getRedirectPath } from "@/lib/auth-check";

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, isLoading: authLoading, initializeAuth } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rateLimited, setRateLimited] = useState(false);
  const [rateLimitSeconds, setRateLimitSeconds] = useState(0);

  // Initialize auth on mount - only on client side
  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  // Fix hydration mismatch - suppress the bis_skin_checked warning
  // Fix hydration mismatch
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Use a separate effect for redirects that only runs on the client
  useEffect(() => {
    if (mounted && !authLoading && isAuthenticated) {
      const user = useAuthStore.getState()?.user;
      
      // If user must change password, redirect them there first
      if (user?.must_change_password) {
        console.log("[Login] User must change password, redirecting to /change-password");
        router.replace("/change-password");
        return;
      }

      const userRole = user?.role;
      const redirectPath = userRole === "admin" ? "/admin/dashboard" : 
        userRole === "encoder" ? "/encoder/dashboard" :
        userRole === "teacher" ? "/teacher/dashboard" :
        userRole === "student" ? "/student/dashboard" :
        userRole === "promoter" ? "/promoter/dashboard" : "/admin/dashboard";
      console.log("[Login] Redirecting to:", redirectPath);
      // Use client-side navigation — a full `window.location.href` reload here
      // races with the redirect effect below (both fire on the same tick after
      // login()), causing the page to rapidly refresh / flicker.
      router.replace(redirectPath);
    }
  }, [mounted, authLoading, isAuthenticated, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Rate limiting check
    const clientIdentifier = typeof window !== 'undefined' ? 
      localStorage.getItem('login_attempts') || 'anonymous' : 'anonymous';
    
    if (!rateLimiters.login.isAllowed(clientIdentifier)) {
      setRateLimited(true);
      setRateLimitSeconds(900); // 15 minutes
      toast.error("Too many login attempts. Please try again later.");
      return;
    }
    
    // Input validation
    const emailValidation = validate.email(email);
    if (!emailValidation.valid) {
      toast.error(emailValidation.error || "Invalid email address");
      return;
    }
    
    if (!password || password.length < 1) {
      toast.error("Please enter your password");
      return;
    }
    
    // Sanitize inputs
    const sanitizedEmail = sanitize.html(email.toLowerCase().trim());
    const sanitizedPassword = password; // Don't sanitize password, send as-is

    setLoading(true);
    
    try {
      // Use proxy for API calls to avoid CORS issues
      let API_BASE_URL = "/api";
      let response;
      
      // Make login API request through proxy
      response = await fetch(`${API_BASE_URL}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ 
          email: sanitizedEmail, 
          password: sanitizedPassword 
        }),
        credentials: "include" // Restored: Backend may need session cookies + Bearer token
      });

      let data;
      
      // First check if response is OK before parsing JSON
      const contentType = response.headers.get("content-type") || "";
      
      if (!response.ok) {
        // Check for rate limiting (429)
        if (response.status === 429) {
          setRateLimited(true);
          setRateLimitSeconds(900);
          
          // Start countdown
          const interval = setInterval(() => {
            setRateLimitSeconds(prev => {
              if (prev <= 1) {
                clearInterval(interval);
                setRateLimited(false);
                return 0;
              }
              return prev - 1;
            });
          }, 1000);
          
          throw new Error(`Too many login attempts. Please try again in 15 minutes.`);
        }
        
        // Try to get error message from response
        if (contentType.includes("application/json")) {
          data = await response.json();
          throw new Error(data.message || `Login failed (${response.status})`);
        } else {
          const responseText = await response.text();
          console.error("[Login] Error response:", response.status, responseText.substring(0, 500));
          throw new Error(`Server error (${response.status}). Please try again later.`);
        }
      }
      
      // Response is OK, parse JSON
      if (!contentType.includes("application/json")) {
        const responseText = await response.text();
        console.error("[Login] Non-JSON response:", responseText.substring(0, 500));
        throw new Error("Invalid response format from server.");
      }
      
      try {
        data = await response.json();
      } catch (e) {
        console.error("[Login] Failed to parse JSON response");
        throw new Error("Invalid JSON response from server.");
      }

      // Store token - API returns { success, message, data: { user, token } }
      if (typeof window !== "undefined") {
        const token = data.data?.token || data.token;
        const user = data.data?.user || data.user;
        // If the backend issues a refresh token (Sanctum refresh flow), store
        // it so silent token refresh can re-authenticate on identity 401s.
        const refreshToken = data.data?.refresh_token || data.refresh_token;
        
        if (token && user) {
          localStorage.setItem("token", token);
          // Save a backup so the auth store can restore the token if
          // handleAuthError prematurely removes it during the dashboard's
          // post-login parallel API calls (see auth-store cooldown).
          localStorage.setItem("token_last_successful", token);
          localStorage.setItem("user", JSON.stringify(user));
          if (refreshToken) {
            localStorage.setItem("refresh_token", refreshToken);
          } else {
            localStorage.removeItem("refresh_token");
          }
          // Reset rate limit on successful login
          rateLimiters.login.reset(clientIdentifier);
        }
      }

      // Login with user data
      const user = data.data?.user || data.user;
      login(user);
      
      toast.success("Login successful!");
      
      // Check if user must change password.
      // Hard-redirect only on true first login (account has never completed a
      // password change in this browser). If the backend re-sends a stale
      // must_change_password flag after a successful change, proceed to the
      // dashboard — the MustChangePasswordBanner handles the warning there
      // instead of blocking the user.
      if (user.must_change_password && !hasPasswordChanged(user.id)) {
        router.replace("/change-password");
        return;
      }
      
      // Redirect based on role (client-side navigation — no full page reload,
      // so it can't race the redirect effect and cause a fast refresh flicker)
      const userRole = user?.role;
      const redirectPath = userRole === "admin" ? "/admin/dashboard" : 
                         userRole === "encoder" ? "/encoder/dashboard" : 
                         userRole === "teacher" ? "/teacher/dashboard" : 
                         userRole === "student" ? "/student/dashboard" : 
                         userRole === "promoter" ? "/promoter/dashboard" : "/";
      
      router.replace(redirectPath);
    } catch (error: any) {
      console.error("Login error:", error);
      toast.error(error.message || "Login failed. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  // Demo login handler - DISABLED for production API
  // Use real credentials to log in
  const handleDemoLogin = (role: "admin" | "encoder") => {
    toast.error("Please use your real credentials to log in.");
  };

  if (!mounted || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4 sm:p-6 md:p-8">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2 mb-6 sm:mb-8">
          <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-xl bg-primary text-white font-bold text-xl">
            <GraduationCap className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <span className="text-xl sm:text-2xl font-bold text-slate-900">Ofijan CMS</span>
        </div>

        <Card className="shadow-lg border-slate-200/60">
          <CardHeader className="text-center px-4 sm:px-6 py-4 sm:py-6">
            <CardTitle className="text-xl sm:text-2xl font-bold">Welcome Back</CardTitle>
            <CardDescription className="text-sm sm:text-base">
              Sign in to access your dashboard
            </CardDescription>
          </CardHeader>
          <CardContent className="px-4 sm:px-6 pb-6 sm:pb-8">
            <form onSubmit={handleSubmit} className="space-y-4">
              <EmailField value={email} onChange={setEmail} disabled={loading} />
              <PasswordField
                value={password}
                onChange={setPassword}
                disabled={loading}
                showPassword={showPassword}
                onToggleShow={() => setShowPassword((v) => !v)}
              />

              <Button
                type="submit"
                className="w-full h-10 sm:h-11 text-sm sm:text-base"
                disabled={loading || rateLimited}
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : rateLimited ? (
                  <>Please wait {rateLimitSeconds}s...</>
                ) : (
                  "Sign In"
                )}
              </Button>
            </form>


          </CardContent>
        </Card>

        <footer className="text-center text-xs sm:text-sm text-slate-500 mt-6 px-4">
          <p>© 2024 Ofijan CMS. All rights reserved.</p>
          <p className="mt-1">Powered by Ofijan Educational Platform</p>
        </footer>
      </div>
    </div>
  );
}

const EmailField = memo(function EmailField({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor="email" className="text-sm font-medium text-slate-700">
        Email
      </label>
      <Input
        id="email"
        type="email"
        placeholder="Enter your email"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className="h-10 sm:h-11"
      />
    </div>
  );
});

const PasswordField = memo(function PasswordField({
  value,
  onChange,
  disabled,
  showPassword,
  onToggleShow,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
  showPassword: boolean;
  onToggleShow: () => void;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor="password" className="text-sm font-medium text-slate-700">
        Password
      </label>
      <div className="relative">
        <Input
          id="password"
          type={showPassword ? "text" : "password"}
          placeholder="Enter your password"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className="h-10 sm:h-11 pr-10"
        />
        <button
          type="button"
          onClick={onToggleShow}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
          aria-label={showPassword ? "Hide password" : "Show password"}
        >
          {showPassword ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
        </button>
      </div>
    </div>
  );
});
