"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Loader2 } from "lucide-react";
import { AIProvider } from "@/providers/ai-provider";
import { AIFloatingWidget } from "@/components/ai/ai-floating-widget";
import { AITextToolbar, useTextSelection } from "@/components/ai/ai-text-toolbar";
import { ReactQueryProvider } from "@/lib/react-query-provider";

export default function CMSLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isLoading, user, initializeAuth } = useAuthStore();
  const [initialized, setInitialized] = useState(false);

  // AI text selection functionality
  const textSelection = useTextSelection();
  const [showToolbar, setShowToolbar] = useState(false);

  // Handle text selection changes
  useEffect(() => {
    if (textSelection) {
      setShowToolbar(true);
    } else {
      setShowToolbar(false);
    }
  }, [textSelection]);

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
      } else if (user?.role === "teacher") {
        router.push("/teacher/dashboard");
      }
    }

    // Role-based route protection
    // Admins can access both admin and encoder routes
    // Encoders can only access encoder routes
    // Teachers can only access teacher routes
    // Students should not access CMS routes
    if (pathname.startsWith("/admin") && user?.role !== "admin") {
      // Encoders, teachers, and students can't access admin routes
      if (user?.role === "encoder") {
        router.push("/encoder/dashboard");
      } else if (user?.role === "teacher") {
        router.push("/teacher/dashboard");
      } else {
        // Unknown role - redirect to login
        router.push("/login");
      }
    }

    if (pathname.startsWith("/encoder") && (user?.role === "student" || user?.role === "teacher")) {
      // Students and teachers shouldn't access encoder routes
      if (user?.role === "teacher") {
        router.push("/teacher/dashboard");
      } else {
        router.push("/login");
      }
    }

    if (pathname.startsWith("/teacher") && user?.role !== "teacher") {
      // Only teachers can access teacher routes
      if (user?.role === "admin") {
        router.push("/admin/dashboard");
      } else if (user?.role === "encoder") {
        router.push("/encoder/dashboard");
      } else {
        router.push("/login");
      }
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
    <ReactQueryProvider>
      <AIProvider defaultRole={user?.role as "admin" | "encoder" | "teacher" | "student"}>
        <div className="min-h-screen bg-slate-50 flex">
          <Sidebar />
          <div className="flex-1 pl-60 transition-all duration-300 flex flex-col min-h-screen">
            <Header />
            <main className="flex-1 p-6">{children}</main>
            <Footer />
          </div>

          {/* AI Components */}
          <AIFloatingWidget
            context={{
              type: pathname.includes('/admin/exams') ? 'exam' :
                pathname.includes('/admin/questions') ? 'question' :
                  pathname.includes('/admin/blog') ? 'blog' :
                    pathname.includes('/admin') ? 'admin' : 'general',
              userRole: user?.role as "admin" | "encoder" | "teacher" | "student"
            }}
          />

          {showToolbar && textSelection && (
            <AITextToolbar
              selectedText={textSelection.text}
              position={textSelection.position}
              onClose={() => setShowToolbar(false)}
              context={{
                type: pathname.includes('/admin/exams') ? 'exam' :
                  pathname.includes('/admin/questions') ? 'question' :
                    pathname.includes('/admin/blog') ? 'blog' :
                      pathname.includes('/admin') ? 'admin' : 'general',
                userRole: user?.role as "admin" | "encoder" | "teacher" | "student"
              }}
            />
          )}
        </div>
      </AIProvider>
    </ReactQueryProvider>
  );
}
