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
import { AdminDataProvider } from "@/lib/contexts/admin-data-context";
import { isAuthPage, shouldRedirectToLogin, getRedirectPath, hasAccessToRoute } from "@/lib/auth-check";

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

  // Extract role slug safely (handles both string and object formats)
  const userRole = typeof user?.role === 'string' 
    ? user.role 
    : (user?.role as any)?.slug || (user?.role as any)?.name?.toLowerCase();

  // Handle redirects after auth is initialized
  useEffect(() => {
    // Only proceed if initialized and not loading
    if (!initialized || isLoading) return;

    const isAuthPath = isAuthPage(pathname);
    
    // If not authenticated, redirect to login (only if not already on auth page)
    if (!isAuthenticated && !isAuthPath) {
      // Use replace instead of push to avoid history clutter during loops
      console.log(`[Auth] Not authenticated on ${pathname}, redirecting to login`);
      router.replace("/login");
      return;
    }

    // If authenticated and on auth page, redirect to appropriate dashboard
    if (isAuthenticated && isAuthPath) {
      const redirectPath = getRedirectPath(userRole);
      console.log(`[Auth] Already authenticated as ${userRole}, redirecting from ${pathname} to ${redirectPath}`);
      router.replace(redirectPath);
      return;
    }

    // Check if user must change password
    if (user?.must_change_password && pathname !== "/change-password") {
      router.push("/change-password");
      return;
    }

    // Check route access permissions
    if (isAuthenticated && userRole && !hasAccessToRoute(userRole, pathname)) {
      const redirectPath = getRedirectPath(userRole);
      console.log(`[Auth] User role "${userRole}" denied access to ${pathname}, redirecting to ${redirectPath}`);
      router.push(redirectPath);
      return;
    }
  }, [initialized, isLoading, isAuthenticated, user, pathname, router, userRole]);

  // Show loading while initializing
  if (!initialized || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50" suppressHydrationWarning>
        <div className="flex flex-col items-center gap-3" suppressHydrationWarning>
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
      <AIProvider defaultRole={userRole as "admin" | "encoder" | "teacher" | "student"}>
        <AdminDataProvider>
          <div className="min-h-screen bg-slate-50 flex" suppressHydrationWarning>
            <Sidebar />
            <div className="flex-1 lg:pl-64 xl:pl-60 flex flex-col min-h-screen">
              <Header />
              <main className="flex-1 p-3 sm:p-4 lg:p-6 2xl:p-8">
                <div className="w-full max-w-[1800px] mx-auto">
                  {children}
                </div>
              </main>
              <Footer />
            </div>

            {/* AI Components */}
            <AIFloatingWidget
              context={{
                type: pathname.includes('/admin/exams') ? 'exam' :
                  pathname.includes('/admin/questions') ? 'question' :
                    pathname.includes('/admin/blog') ? 'blog' :
                      pathname.includes('/admin') ? 'admin' : 'general',
                userRole: userRole as "admin" | "encoder" | "teacher" | "student"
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
                  userRole: userRole as "admin" | "encoder" | "teacher" | "student"
                }}
              />
            )}
          </div>
        </AdminDataProvider>
      </AIProvider>
    </ReactQueryProvider>
  );
}
