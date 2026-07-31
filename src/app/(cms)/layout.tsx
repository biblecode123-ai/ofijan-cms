"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuthStore, hasPasswordChanged } from "@/store/auth-store";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Loader2 } from "lucide-react";
import dynamic from "next/dynamic";
import { AIProvider } from "@/providers/ai-provider";
import { useTextSelection } from "@/components/ai/use-text-selection";

// Lazy-load the AI widgets — keeps ~900 lines of chat UI + ai-service out of every CMS page's initial bundle.
// The floating widget renders a small fixed button; the text toolbar only appears on text selection.
const AIFloatingWidget = dynamic(
  () => import("@/components/ai/ai-floating-widget").then((m) => m.AIFloatingWidget),
  { ssr: false }
);
const AITextToolbar = dynamic(
  () => import("@/components/ai/ai-text-toolbar").then((m) => m.AITextToolbar),
  { ssr: false }
);
import { ReactQueryProvider } from "@/lib/react-query-provider";
import { AdminDataProvider } from "@/lib/contexts/admin-data-context";
import { isAuthPage, getRedirectPath, hasAccessToRoute } from "@/lib/auth-check";
import { getRobustRoleSlug } from "@/lib/utils";
import { ErrorBoundary } from "@/components/error-boundary";
import { MustChangePasswordBanner } from "@/components/layout/must-change-password-banner";

// Supported AI roles — promoter uses encoder-level AI features
type AIRole = "admin" | "encoder" | "teacher" | "student";
const toAIRole = (role: string): AIRole => {
  if (["admin", "encoder", "teacher", "student"].includes(role)) return role as AIRole;
  return "student"; // fallback for promoter and unknown roles
};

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

  // Extract role slug safely and robustly
  const userRole = getRobustRoleSlug(user);

  const aiRole = toAIRole(userRole || "student");

  // Redirect rate limiter: prevents rapid redirects that cause page vibration
  const redirectRef = useRef<{ lastTime: number; target: string }>({ lastTime: 0, target: '' });

  // Handle redirects after auth is initialized
  useEffect(() => {
    if (!initialized || isLoading) return;

    const now = Date.now();

    // Rate-limit redirects: ignore if we redirected to the same target within 3 seconds
    const isRedirectRecent = (target: string) =>
      now - redirectRef.current.lastTime < 3_000 && redirectRef.current.target === target;

    const isAuthPath = isAuthPage(pathname);

    // If authenticated and on auth page (login/register), redirect to dashboard.
    // This is the ONLY place we redirect FROM auth pages — the login page itself
    // no longer auto-bounces authenticated users (see login/page.tsx).
    if (isAuthenticated && isAuthPath) {
      const redirectPath = getRedirectPath(userRole);
      if (!isRedirectRecent(redirectPath)) {
        console.log(`[Auth] Already authenticated as ${userRole}, redirecting from ${pathname} to ${redirectPath}`);
        redirectRef.current = { lastTime: now, target: redirectPath };
        router.replace(redirectPath);
      }
      return;
    }

    // If not authenticated and not on an auth page, redirect to login.
    // We use window.location.href (same mechanism as the auth store's
    // `auth:token-expired` listener) rather than router.replace — having
    // two different navigation mechanisms (soft + hard) competing caused
    // the rapid page-refresh loop. Both now use hard navigation.
    if (!isAuthenticated && !isAuthPath) {
      // SAFETY NET: If the token was removed from localStorage (e.g., by
      // handleAuthError firing before the cooldown listener had a chance to
      // restore it), but a backup token still exists, restore it and
      // re-authenticate instead of immediately redirecting to login.
      if (typeof window !== 'undefined') {
        const backup = localStorage.getItem('token_last_successful');
        const storedUser = localStorage.getItem('user');
        if (backup && storedUser) {
          console.log('[Auth] Token missing but backup+user exist — restoring session');
          localStorage.setItem('token', backup);
          // Refresh the cooldown timestamp so the listener can protect this
          // restored session from immediate follow-up 401s.
          localStorage.setItem('login_timestamp', String(Date.now()));
          try {
            const parsedUser = JSON.parse(storedUser);
            useAuthStore.getState().setUser(parsedUser);
            // After restoring, re-check auth state on next render cycle
            return;
          } catch {
            // Parsing failed — clear and redirect
            localStorage.removeItem('user');
            localStorage.removeItem('token_last_successful');
          }
        }
      }

      const loginTarget = '/login';
      if (typeof window !== 'undefined' && !window.location.pathname.includes('/login') && !isRedirectRecent(loginTarget)) {
        console.log(`[Auth] Not authenticated on ${pathname}, redirecting to login`);
        redirectRef.current = { lastTime: now, target: loginTarget };
        window.location.href = loginTarget;
      }
      return;
    }

    // Check if user must change password.
    // Hard-redirect ONLY when the account has never completed a password
    // change in this browser (true first-login enforcement). Once the user
    // has changed it (marker set), a stale backend flag — e.g. the backend
    // ignores the flip and re-sends must_change_password on the /user
    // response — must NOT trap them in a redirect loop; the
    // MustChangePasswordBanner renders the warning on the page instead.
    if (
      user?.must_change_password &&
      pathname !== "/change-password" &&
      !hasPasswordChanged(user.id)
    ) {
      if (!isRedirectRecent("/change-password")) {
        console.log(`[Auth] User must change password, redirecting from ${pathname}`);
        redirectRef.current = { lastTime: now, target: "/change-password" };
        router.push("/change-password");
      }
      return;
    }

    // Check route access permissions
    if (isAuthenticated && userRole && !hasAccessToRoute(userRole, pathname)) {
      const redirectPath = getRedirectPath(userRole);
      if (!isRedirectRecent(redirectPath)) {
        console.log(`[Auth] User role "${userRole}" denied access to ${pathname}, redirecting to ${redirectPath}`);
        redirectRef.current = { lastTime: now, target: redirectPath };
        router.replace(redirectPath);
      }
      return;
    }
  }, [initialized, isLoading, isAuthenticated, user, pathname, router, userRole]);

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
      <AIProvider defaultRole={aiRole}>
        <AdminDataProvider>
          <div className="min-h-screen bg-slate-50 flex">
            <Sidebar />
            <div className="flex-1 lg:pl-64 flex flex-col min-h-screen min-w-0">
              <Header />
              <main className="flex-1 p-3 sm:p-4 lg:p-6 2xl:p-8 min-w-0 overflow-x-auto">
                <div className="w-full max-w-[1800px] mx-auto">
                  <MustChangePasswordBanner />
                  <ErrorBoundary>
                    {children}
                  </ErrorBoundary>
                </div>
              </main>
              <Footer />
            </div>

            {/* AI Components */}
            <AIFloatingWidget
              context={{
                type: pathname.includes('/admin/exams') ? 'exam' :
                  pathname.includes('/admin/questions') ? 'question' :
                    pathname.includes('/admin') ? 'admin' : 'general',
                userRole: aiRole,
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
                      pathname.includes('/admin') ? 'admin' : 'general',
                  userRole: aiRole,
                }}
              />
            )}
          </div>
        </AdminDataProvider>
      </AIProvider>
    </ReactQueryProvider>
  );
}
