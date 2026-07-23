"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { memo, useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { safeRender } from "@/lib/utils/safe-render";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { Menu, LogOut, X } from "lucide-react";
import { SidebarSection } from "./sidebar-section";
import { OpenItemProvider } from "./sidebar-item";
import {
  adminSidebarConfig,
  encoderSidebarConfig,
  teacherSidebarConfig,
} from "./sidebar-config";

interface SidebarProps {
  className?: string;
}

export const Sidebar = memo(function Sidebar({ className }: SidebarProps) {
  const pathname = usePathname();
  const { user, logout } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const userRole = typeof user?.role === 'string' 
    ? user.role 
    : (user?.role as any)?.slug || (user?.role as any)?.name?.toLowerCase();

  const menuConfig = userRole === "admin"
    ? adminSidebarConfig
    : userRole === "teacher"
      ? teacherSidebarConfig
      : encoderSidebarConfig;

  return (
    <>
      {/* Mobile Menu Toggle Button */}
      <Button
        variant="ghost"
        size="icon"
        className="fixed top-4 left-4 z-50 lg:hidden bg-[#3d3578] text-white hover:bg-[#4a41a0] shadow-md rounded-xl"
        onClick={() => setMobileOpen(!mobileOpen)}
        aria-label="Toggle Navigation Menu"
      >
        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </Button>

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed left-0 top-0 z-40 h-screen w-64 transition-transform duration-300 ease-in-out flex flex-col bg-[#3d3578] text-white border-r border-white/10 shadow-2xl",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
          className
        )}
      >
        {/* Top Gradient Glow */}
        <div className="absolute top-0 right-0 h-64 w-64 bg-primary/10 blur-[100px] -z-10 opacity-50 pointer-events-none" />

        {/* Logo Header */}
        <div className="flex h-20 items-center justify-between border-b border-white/10 px-6 shrink-0 bg-[#594fb6]/20">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-primary to-brand text-white font-black text-xl shadow-lg shadow-primary/20 transition-transform group-hover:scale-105 group-hover:rotate-3">
              O
            </div>
            <span className="text-xl font-black tracking-tight bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent">
              Ofijan CMS
            </span>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="text-white/40 hover:text-white hover:bg-white/10 rounded-xl h-8 w-8 lg:hidden"
            onClick={() => setMobileOpen(false)}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 overflow-y-auto px-3 py-6 custom-scrollbar">
          <OpenItemProvider>
            {menuConfig.map((section, index) => (
              <SidebarSection
                key={index}
                section={section}
                collapsed={false}
              />
            ))}
          </OpenItemProvider>
        </nav>

        {/* User Info & Logout Footer */}
        <div className="shrink-0 p-4 border-t border-white/10 bg-[#594fb6]/10 backdrop-blur-sm">
          {user && (
            <div className="flex items-center gap-3 p-3 rounded-[1.25rem] bg-white/[0.03] border border-white/5 group transition-all hover:bg-white/[0.05]">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-tr from-primary to-brand text-white text-base font-black shadow-xl ring-2 ring-white/10 group-hover:ring-brand/40 transition-all shrink-0">
                {safeRender(user.name).charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 overflow-hidden min-w-0">
                <p className="truncate text-sm font-bold text-white/90">{safeRender(user.name)}</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)] shrink-0" />
                  <p className="truncate text-[10px] text-white/40 uppercase tracking-[0.15em] font-black">
                    {typeof user.role === "string" 
                      ? user.role 
                      : safeRender((user.role as any)?.name || (user.role as any)?.slug || "User")}
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={logout}
                className="text-white/30 hover:text-red-400 hover:bg-red-400/10 h-9 w-9 rounded-xl transition-colors shrink-0"
                title="Logout"
              >
                <LogOut className="h-5 w-5" />
              </Button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Backdrop Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden transition-all duration-300"
          onClick={() => setMobileOpen(false)}
        />
      )}
    </>
  );
});
