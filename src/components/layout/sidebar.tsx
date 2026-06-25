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
          "fixed left-0 top-0 z-40 h-screen transition-all duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] flex flex-col bg-white text-slate-900 border-r border-slate-200 shadow-lg",
          collapsed ? "-translate-x-full lg:translate-x-0 lg:w-20" : "translate-x-0 w-72",
          className
        )}
      >

        {/* Logo */}
        <div className="flex h-20 items-center justify-between border-b border-slate-200 px-6 shrink-0 bg-white">
          {!collapsed && (
            <Link href="/" className="flex items-center gap-3 group">
              <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand via-purple-600 to-brand text-white font-black text-lg shadow-md transition-all duration-300 group-hover:shadow-lg group-hover:scale-105">
                <span className="relative">O</span>
              </div>
              <div className="flex flex-col">
                <span className="text-lg font-bold tracking-tight text-slate-900">Ofijan CMS</span>
                <span className="text-[9px] font-semibold text-slate-400 tracking-wider uppercase">Admin</span>
              </div>
            </Link>
          )}
          {collapsed && (
            <Link href="/" className="flex items-center justify-center flex-1">
              <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand via-purple-600 to-brand text-white font-black text-lg shadow-md transition-all duration-300 hover:shadow-lg hover:scale-110" title="Ofijan CMS">
                <span className="relative">O</span>
              </div>
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg h-9 w-9 transition-all duration-300"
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
         <nav className="flex-1 overflow-y-auto px-4 py-5 custom-scrollbar">
           <div className="space-y-0.5">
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
        <div className="shrink-0 p-4 border-t border-slate-200 bg-white">
          {!collapsed && user && (
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 group transition-all duration-300 hover:bg-slate-100 hover:border-slate-300 hover:shadow-sm">
                <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-brand to-purple-600 text-white text-sm font-bold shadow-md transition-all duration-300 group-hover:scale-105">
                  <span className="relative">{safeRender(user.name).charAt(0).toUpperCase()}</span>
                </div>
                <div className="flex-1 overflow-hidden">
                  <p className="truncate text-sm font-semibold text-slate-900">{safeRender(user.name)}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="relative flex h-2 w-2">
                      <div className="absolute inset-0 rounded-full bg-emerald-500 animate-ping opacity-75" />
                      <div className="relative h-2 w-2 rounded-full bg-emerald-500" />
                    </div>
                    <p className="truncate text-[10px] text-slate-500 uppercase tracking-wider font-medium">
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
                  className="text-slate-400 hover:text-red-600 hover:bg-red-50 h-9 w-9 rounded-lg transition-all duration-300"
                  title="Logout"
                >
                  <LogOut className="h-5 w-5" />
                </Button>
              </div>
            </div>
          )}
          {collapsed && user && (
            <div className="flex flex-col items-center gap-4 py-4">
              <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-brand to-purple-600 text-white text-sm font-bold shadow-md transition-all duration-300 cursor-pointer hover:scale-110" title={safeRender(user.name)}>
                <span className="relative">{safeRender(user.name).charAt(0).toUpperCase()}</span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={logout}
                className="text-slate-400 hover:text-red-600 hover:bg-red-50 h-9 w-9 rounded-lg transition-all duration-300"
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
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm lg:hidden transition-all duration-300"
          onClick={() => setCollapsed(true)}
        />
      )}
    </>
  );
});
