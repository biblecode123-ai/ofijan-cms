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
import { InstructionCleanup } from "@/components/admin/instruction-cleanup";

type AIRole = "admin" | "encoder" | "teacher" | "student";
const toAIRole = (role: string): AIRole => {
  if (["admin", "encoder", "teacher", "student"].includes(role)) return role as AIRole;
  return "student";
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

  const textSelection = useTextSelection();
  const [showToolbar, setShowToolbar] = useState(false);

  useEffect(() => {
    if (textSelection) {
      setShowToolbar(true);
    } else {
      setShowToolbar(false);
    }
  }, [textSelection]);

  useEffect(() => {
    initializeAuth();
    setInitialized(true);
  }, [initializeAuth]);

  const userRole = getRobustRoleSlug(user);
  const aiRole = toAIRole(userRole || "student");

  const redirectRef = useRef<{ lastTime: number; target: string }>({ lastTime: 0, target: '' });

  useEffect(() => {
    if (!initialized || isLoading) return;

    const now = Date.now();

    const isRedirectRecent = (target: string) =>
      now - redirectRef.current.lastTime < 3_000 && redirectRef.current.target === target;

    const isAuthPath = isAuthPage(pathname);

    if (isAuthenticated && isAuthPath) {
      const redirectPath = getRedirectPath(userRole);
      if (!isRedirectRecent(redirectPath)) {
        redirectRef.current = { lastTime: now, target: redirectPath };
        router.replace(redirectPath);
      }
      return;
    }

    if (!isAuthenticated && !isAuthPath) {
      if (typeof window !== 'undefined') {
        const backup = localStorage.getItem('token_last_successful');
        const storedUser = localStorage.getItem('user');
        if (backup && storedUser) {
          localStorage.setItem('token', backup);
          localStorage.setItem('login_timestamp', String(Date.now()));
          try {
            const parsedUser = JSON.parse(storedUser);
            useAuthStore.getState().setUser(parsedUser);
            return;
          } catch {
            localStorage.removeItem('user');
            localStorage.removeItem('token_last_successful');
          }
        }
      }

      const loginTarget = '/login';
      if (typeof window !== 'undefined' && !window.location.pathname.includes('/login') && !isRedirectRecent(loginTarget)) {
        redirectRef.current = { lastTime: now, target: loginTarget };
        window.location.href = loginTarget;
      }
      return;
    }

    if (
      user?.must_change_password &&
      pathname !== "/change-password" &&
      !hasPasswordChanged(user.id)
    ) {
      if (!isRedirectRecent("/change-password")) {
        redirectRef.current = { lastTime: now, target: "/change-password" };
        router.push("/change-password");
      }
      return;
    }

    if (isAuthenticated && userRole && !hasAccessToRoute(userRole, pathname)) {
      const redirectPath = getRedirectPath(userRole);
      if (!isRedirectRecent(redirectPath)) {
        redirectRef.current = { lastTime: now, target: redirectPath };
        router.replace(redirectPath);
      }
      return;
    }
  }, [initialized, isLoading, isAuthenticated, user, pathname, router, userRole]);

  if (!initialized || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F2F3EF]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
          <p className="text-sm text-[#6E6D78]">Loading the workspace...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <ReactQueryProvider>
      <AIProvider defaultRole={aiRole}>
        <AdminDataProvider>
          <InstructionCleanup enabled={isAuthenticated && userRole === "admin"} />
          <div className="min-h-screen bg-[#F2F3EF] flex">
            <Sidebar />
            <div className="flex-1 lg:pl-64 flex flex-col min-h-screen min-w-0">
              <Header />
              <main className="flex-1 px-3 py-4 sm:px-5 lg:px-7 lg:py-6 min-w-0 overflow-x-auto">
                <div className="w-full max-w-[1680px] mx-auto">
                  <MustChangePasswordBanner />
                  <ErrorBoundary>
                    {children}
                  </ErrorBoundary>
                </div>
              </main>
              <Footer />
            </div>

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
