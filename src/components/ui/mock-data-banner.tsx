"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Banner component that displays at the top of pages showing mock data.
 */
export function MockDataBanner({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-xl border-2 border-amber-300 bg-amber-50 px-4 py-3 text-sm",
        className
      )}
    >
      <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-amber-800">MOCK DATA — Not from database</p>
        <p className="text-amber-700 text-xs mt-0.5">
          The backend was unreachable, so this page is showing sample data. Changes may not persist.
        </p>
      </div>
    </div>
  );
}
