"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { GraduationCap, Loader2, Eye, EyeOff } from "lucide-react";
import { validate, rateLimiters, sanitize } from "@/lib/security";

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
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  // Redirect if already authenticated
  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      // Redirect based on user role
      const userRole = useAuthStore.getState()?.user?.role;
      if (userRole === "encoder") {
        router.push("/encoder/dashboard");
      } else {
        router.push("/admin/dashboard");
      }
    }
  }, [authLoading, isAuthenticated, router]);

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
    response = await fetch(`/api/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ 
        email: sanitizedEmail, 
        password: sanitizedPassword 
      }),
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
        
        if (token && user) {
          localStorage.setItem("token", token);
          localStorage.setItem("user", JSON.stringify(user));
          // Reset rate limit on successful login
          rateLimiters.login.reset(clientIdentifier);
        }
      }

      // Login with user data
      const user = data.data?.user || data.user;
      login(user);
      
      toast.success("Login successful!");
      
      // Check if user must change password
      if (user.must_change_password) {
        router.replace("/change-password");
        return;
      }
      
      // Redirect based on role (use replace to avoid back button issues)
      if (user.role === "admin") {
        router.replace("/admin/dashboard");
      } else if (user.role === "encoder") {
        router.replace("/encoder/dashboard");
      } else if (user.role === "teacher") {
        router.replace("/teacher/dashboard");
      } else if (user.role === "student") {
        router.replace("/student/dashboard");
      } else {
        router.replace("/");
      }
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

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2 mb-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-white font-bold text-xl">
            <GraduationCap className="h-6 w-6" />
          </div>
          <span className="text-2xl font-bold text-slate-900">Ofijan CMS</span>
        </div>

        <Card className="shadow-lg border-slate-200/60">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold">Welcome Back</CardTitle>
            <CardDescription>
              Sign in to access your dashboard
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="email" className="text-sm font-medium text-slate-700">
                  Email
                </label>
                <Input
                  id="email"
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                  className="h-11"
                />
              </div>
              
              <div className="space-y-2">
                <label htmlFor="password" className="text-sm font-medium text-slate-700">
                  Password
                </label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    className="h-11 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full h-11"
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

            <div className="mt-6 text-center">
              <p className="text-sm text-slate-600">
                Don't have an account?{" "}
                <a href="/register" className="text-primary hover:underline font-medium">
                  Create one
                </a>
              </p>
            </div>
          </CardContent>
        </Card>

        <footer className="text-center text-sm text-slate-500 mt-6">
          <p>© 2024 Ofijan CMS. All rights reserved.</p>
          <p className="mt-1">Powered by Ofijan Educational Platform</p>
        </footer>
      </div>
    </div>
  );
}
