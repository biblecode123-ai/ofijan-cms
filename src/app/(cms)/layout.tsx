"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Loader2 } from "lucide-react";

export default function CMSLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isLoading, user, initializeAuth } = useAuthStore();
  const [initialized, setInitialized] = useState(false);

  // Initialize auth on mount
  useEffect(() => {
    initializeAuth();
    setInitialized(true);
  }, [initializeAuth]);

  // Handle redirects after auth is initialized
  useEffect(() => {
    if (!initialized || isLoading) return;

    // If not authenticated, redirect to login
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }

    // Check if user must change password - redirect to change password page
    if (user?.must_change_password && pathname !== "/change-password") {
      router.push("/change-password");
      return;
    }

    // Redirect based on role when accessing root
    if (pathname === "/") {
      if (user?.role === "admin") {
        router.push("/admin/dashboard");
      } else if (user?.role === "encoder") {
        router.push("/encoder/dashboard");
      }
    }

    // Role-based route protection
    // Admins can access both admin and encoder routes
    // Encoders can only access encoder routes
    // Students should not access CMS routes
    if (pathname.startsWith("/admin") && user?.role !== "admin") {
      // Encoders and students can't access admin routes
      if (user?.role === "encoder") {
        router.push("/encoder/dashboard");
      } else {
        // Unknown role - redirect to login
        router.push("/login");
      }
    }
    
    if (pathname.startsWith("/encoder") && user?.role === "student") {
      // Students shouldn't access encoder/admin routes
      router.push("/login");
    }
  }, [initialized, isLoading, isAuthenticated, user, pathname, router]);

  // Show loading while initializing
  if (!initialized || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-slate-500">Loading...</p>
        </div>
      </div>
    );
  }

  // Don't render anything while redirecting
  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar />
      <div className="flex-1 pl-60 transition-all duration-300 flex flex-col min-h-screen">
        <Header />
        <main className="flex-1 p-6">{children}</main>
        <Footer />
      </div>
    </div>
  );
}
