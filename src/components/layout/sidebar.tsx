"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { memo, useState } from "react";
import { cn } from "@/lib/utils";
import { safeRender } from "@/lib/utils/safe-render";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import {
   ChevronLeft,
   Menu,
   LogOut,
 } from "lucide-react";
import { SidebarSection } from "./sidebar-section";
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
  const [collapsed, setCollapsed] = useState(false);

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
      {/* Mobile Menu Button */}
      <Button
        variant="ghost"
        size="icon"
        className="fixed top-4 left-4 z-50 lg:hidden bg-white/10 backdrop-blur-md border border-white/20 hover:bg-white/20"
        onClick={() => setCollapsed(!collapsed)}
      >
        <Menu className="h-5 w-5 text-white" />
      </Button>

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed left-0 top-0 z-40 h-screen transition-all duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] flex flex-col bg-gradient-to-b from-[#2d2566] via-[#3d3578] to-[#2d2566] text-white border-r border-white/10 shadow-2xl",
          collapsed ? "-translate-x-full lg:translate-x-0 lg:w-20" : "translate-x-0 w-72",
          className
        )}
      >
        {/* Top Gradient Glow */}
        <div className="absolute top-0 right-0 h-96 w-96 bg-primary/20 blur-[120px] -z-10 opacity-40" />
        <div className="absolute bottom-0 left-0 h-64 w-64 bg-brand/15 blur-[100px] -z-10 opacity-30" />

        {/* Logo */}
        <div className="flex h-20 items-center justify-between border-b border-white/10 px-6 shrink-0 bg-gradient-to-r from-white/5 to-transparent backdrop-blur-sm">
          {!collapsed && (
            <Link href="/" className="flex items-center gap-3 group">
              <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-primary via-purple-500 to-brand text-white font-black text-xl shadow-xl shadow-primary/30 transition-all duration-300 group-hover:scale-105 group-hover:shadow-2xl group-hover:shadow-primary/40">
                <div className="absolute inset-0 rounded-2xl bg-gradient-to-tr from-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <span className="relative">O</span>
              </div>
              <div className="flex flex-col">
                <span className="text-lg font-black tracking-tight bg-gradient-to-r from-white to-white/70 bg-clip-text text-transparent">Ofijan CMS</span>
                <span className="text-[9px] font-medium text-white/40 tracking-wider uppercase">Admin Panel</span>
              </div>
            </Link>
          )}
          {collapsed && (
            <Link href="/" className="flex items-center justify-center flex-1">
              <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-primary via-purple-500 to-brand text-white font-black text-xl shadow-xl shadow-primary/30 transition-all duration-300 hover:scale-110 hover:shadow-2xl hover:shadow-primary/40">
                <div className="absolute inset-0 rounded-2xl bg-gradient-to-tr from-white/20 to-transparent opacity-0 hover:opacity-100 transition-opacity duration-300" />
                <span className="relative">O</span>
              </div>
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="text-white/40 hover:text-white hover:bg-white/10 rounded-xl h-9 w-9 transition-all duration-300 hover:scale-110"
            onClick={() => setCollapsed(!collapsed)}
          >
            <ChevronLeft
              className={cn(
                "h-5 w-5 transition-transform duration-500 ease-in-out",
                collapsed && "rotate-180"
              )}
            />
          </Button>
        </div>

        {/* Navigation */}
         <nav className="flex-1 overflow-y-auto px-3 py-6 custom-scrollbar">
           <div className="space-y-1">
             {menuConfig.map((section, index) => (
               <SidebarSection
                 key={index}
                 section={section}
                 collapsed={collapsed}
               />
             ))}
           </div>
         </nav>

        {/* User Info & Quick Actions */}
        <div className="shrink-0 p-4 border-t border-white/10 bg-gradient-to-r from-white/5 to-transparent backdrop-blur-md">
          {!collapsed && user && (
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-gradient-to-br from-white/[0.05] to-white/[0.02] border border-white/10 group transition-all duration-300 hover:bg-white/[0.08] hover:border-white/15 hover:shadow-lg hover:shadow-white/5">
                <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-primary via-purple-500 to-brand text-white text-base font-black shadow-xl ring-2 ring-white/10 group-hover:ring-brand/50 transition-all duration-300 group-hover:scale-105">
                  <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  <span className="relative">{safeRender(user.name).charAt(0).toUpperCase()}</span>
                </div>
                <div className="flex-1 overflow-hidden">
                  <p className="truncate text-sm font-bold text-white/95">{safeRender(user.name)}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="relative flex h-2 w-2">
                      <div className="absolute inset-0 rounded-full bg-emerald-500 animate-ping opacity-75" />
                      <div className="relative h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                    </div>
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
                  className="text-white/30 hover:text-red-400 hover:bg-red-400/10 h-9 w-9 rounded-xl transition-all duration-300 hover:scale-110"
                  title="Logout"
                >
                  <LogOut className="h-5 w-5" />
                </Button>
              </div>
            </div>
          )}
          {collapsed && user && (
            <div className="flex flex-col items-center gap-4 py-4">
              <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-primary via-purple-500 to-brand text-white text-base font-black shadow-xl ring-2 ring-white/10 hover:ring-brand/50 transition-all duration-300 cursor-pointer hover:scale-110" title={safeRender(user.name)}>
                <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-white/20 to-transparent opacity-0 hover:opacity-100 transition-opacity duration-300" />
                <span className="relative">{safeRender(user.name).charAt(0).toUpperCase()}</span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={logout}
                className="text-white/30 hover:text-red-400 hover:bg-red-400/10 h-9 w-9 rounded-xl transition-all duration-300 hover:scale-110"
                title="Logout"
              >
                <LogOut className="h-5 w-5" />
              </Button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Overlay */}
      {!collapsed && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden transition-all duration-300"
          onClick={() => setCollapsed(true)}
        />
      )}
    </>
  );
});
