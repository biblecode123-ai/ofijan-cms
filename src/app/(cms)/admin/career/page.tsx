"use client";

import React from "react";
import dynamic from "next/dynamic";

// career-analytics bundles recharts (~500KB) — keep it in its own chunk.
const CareerAnalytics = dynamic(
  () => import("@/components/admin/career-analytics").then((m) => m.CareerAnalytics),
  {
    ssr: false,
    loading: () => <div className="h-96 rounded-xl bg-slate-100 animate-pulse" />,
  }
);
import { 
  FileText,
  ChevronRight,
  Home
} from "lucide-react";
import Link from "next/link";

export default function AdminCareerAnalyticsPage() {
  return (
    <div className="container mx-auto py-6 px-4 space-y-6 max-w-7xl animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-2">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 italic">Career Suite Analytics</h1>
          <p className="text-slate-500 mt-1">Monitor CV Maker & Letter Generator usage across the platform</p>

          <nav className="flex items-center gap-2 text-[10px] font-bold text-slate-400 mt-3 uppercase tracking-wider">
            <Link href="/admin/dashboard" className="hover:text-blue-600 transition-colors flex items-center gap-1">
              <Home className="h-3 w-3" />
              Admin
            </Link>
            <ChevronRight className="h-2 w-2" />
            <span className="text-slate-600">Career Analytics</span>
          </nav>
        </div>
        
        <div className="flex items-center gap-3 bg-white p-3 px-5 rounded-2xl shadow-sm border border-slate-100">
          <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-bold text-slate-600 uppercase tracking-widest">Real-time Tracking Active</span>
        </div>
      </div>

      <CareerAnalytics />
    </div>
  );
}
