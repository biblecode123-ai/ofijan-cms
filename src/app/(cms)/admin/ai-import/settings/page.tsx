"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function AISettingsRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/admin/settings?tab=ai");
  }, [router]);

  return (
    <div className="flex items-center justify-center h-64">
      <p className="text-sm text-slate-500">Redirecting to System Settings...</p>
    </div>
  );
}
