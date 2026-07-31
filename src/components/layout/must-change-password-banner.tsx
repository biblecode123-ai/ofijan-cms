"use client";

import Link from "next/link";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { ShieldAlert, ArrowRight, Lock } from "lucide-react";

/**
 * Non-blocking warning banner shown on CMS pages (including every dashboard)
 * when the current session still carries `must_change_password = true`.
 *
 * This is the safety net for the case where the backend ignores the flag flip
 * and re-sends `must_change_password` on the /user response after a successful
 * change. First-login enforcement is still a hard redirect (see (cms)/layout.tsx);
 * once an account has completed a change in this browser, a stale backend flag
 * renders this banner instead of trapping the user in a redirect loop.
 */
export function MustChangePasswordBanner() {
  const user = useAuthStore((s) => s.user);

  if (!user?.must_change_password) return null;

  return (
    <div
      role="alert"
      className="mb-6 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 via-orange-50 to-amber-100 shadow-sm"
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 sm:p-5">
        <div className="shrink-0 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-amber-900">Your password needs to be updated</p>
          <p className="text-xs text-amber-700/80 mt-0.5 leading-relaxed">
            For security, please set a new password before continuing. This notice stays until
            the change is confirmed.
          </p>
        </div>
        <Button
          asChild
          size="sm"
          className="shrink-0 bg-amber-600 text-white hover:bg-amber-700 rounded-lg font-semibold"
        >
          <Link href="/change-password">
            <Lock className="h-3.5 w-3.5 mr-1.5" />
            Change Password
            <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
