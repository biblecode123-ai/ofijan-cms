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
  ChevronRight,
  LayoutDashboard,
  Zap,
  Sparkles
} from "lucide-react";
import Link from "next/link";

export default function CareerAdminPage() {
  return (
    <div className="container mx-auto py-10 px-6 space-y-12 max-w-7xl animate-in fade-in duration-700">
      {/* Premium Dynamic Header */}
      <div className="relative overflow-hidden rounded-[3rem] bg-slate-900 p-12 lg:p-16 shadow-[0_32px_64px_-12px_rgba(0,0,0,0.5)] group">
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-[600px] h-[600px] bg-blue-600/10 rounded-full blur-[120px] group-hover:bg-blue-600/20 transition-all duration-1000" />
        <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-[400px] h-[400px] bg-indigo-600/10 rounded-full blur-[100px] group-hover:bg-indigo-600/20 transition-all duration-1000" />
        
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-12">
          <div className="space-y-6">
            <div className="flex items-center gap-3 text-blue-400 font-black text-xs uppercase tracking-[0.4em]">
              <div className="h-[2px] w-10 bg-blue-400" />
              Administrative Overview
            </div>
            <h1 className="text-5xl lg:text-7xl font-black text-white tracking-tighter leading-tight">
              Platform <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-400 to-emerald-400">Intelligence</span>
            </h1>
            <p className="text-slate-400 text-xl font-medium max-w-2xl leading-relaxed opacity-80">
              Monitor total CV Maker usage, feature adoption, and live user data metrics across the ecosystem.
            </p>
            
            <nav className="flex items-center gap-3 text-[11px] font-black text-slate-500 pt-4 uppercase tracking-widest">
              <Link href="/admin/dashboard" className="hover:text-white transition-colors flex items-center gap-2">
                <LayoutDashboard className="h-3.5 w-3.5" />
                Control Center
              </Link>
              <ChevronRight className="h-3 w-3" />
              <span className="text-blue-400">Career Intelligence Analytics</span>
            </nav>
          </div>
          
          <div className="lg:w-1/3">
             <div className="bg-white/5 backdrop-blur-3xl border border-white/10 p-10 rounded-[2.5rem] relative shadow-2xl overflow-hidden group/card shadow-blue-500/5">
                <div className="absolute top-0 right-0 p-4">
                   <Zap className="h-6 w-6 text-amber-400 animate-pulse" />
                </div>
                <div className="space-y-8">
                   <div className="flex items-center gap-5">
                      <div className="p-4 bg-gradient-to-br from-blue-500 to-blue-700 rounded-2xl shadow-xl ring-8 ring-blue-500/10">
                         <Sparkles className="h-7 w-7 text-white" />
                      </div>
                      <div>
                         <h4 className="text-white text-2xl font-black tracking-tight">AI Active</h4>
                         <p className="text-blue-400 text-[10px] font-black uppercase tracking-widest">Live Sync Protocol</p>
                      </div>
                   </div>
                   <div className="space-y-4">
                      <div className="flex justify-between items-center text-xs font-bold">
                         <span className="text-slate-400">Data Synchronization</span>
                         <span className="text-emerald-400">100% Secure</span>
                      </div>
                      <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
                         <div className="h-full w-full bg-gradient-to-r from-blue-500 to-emerald-500" />
                      </div>
                   </div>
                   <div className="pt-4 flex flex-wrap gap-2">
                      <div className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-[9px] font-black text-slate-400 uppercase tracking-widest">UTF-8 Compliance</div>
                      <div className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-[9px] font-black text-slate-400 uppercase tracking-widest">Admin Privacy</div>
                   </div>
                </div>
             </div>
          </div>
        </div>
      </div>

      <CareerAnalytics />
    </div>
  );
}
