"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { memo, useState, useEffect, useRef } from "react";
import { cn, getRobustRoleSlug } from "@/lib/utils";
import { safeRender } from "@/lib/utils/safe-render";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { Menu, LogOut, X, Search, Command } from "lucide-react";
import { SidebarSection } from "./sidebar-section";
import { OpenItemProvider } from "./sidebar-item";
import {
  adminSidebarConfig,
  encoderSidebarConfig,
  teacherSidebarConfig,
  promoterSidebarConfig,
} from "./sidebar-config";
import type { SidebarConfig } from "./sidebar-types";

interface SidebarProps {
  className?: string;
}

export const Sidebar = memo(function Sidebar({ className }: SidebarProps) {
  const pathname = usePathname();
  const { user, logout } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileOpen(false);
    setSearchQuery("");
  }, [pathname]);

  // Keyboard shortcut to focus search (Cmd/Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const userRole = getRobustRoleSlug(user);

  const menuConfig = userRole === "admin"
    ? adminSidebarConfig
    : userRole === "teacher"
      ? teacherSidebarConfig
      : userRole === "promoter"
        ? promoterSidebarConfig
        : encoderSidebarConfig;

  return (
    <>
      {/* Mobile Menu Toggle Button */}
      <Button
        variant="ghost"
        size="icon"
        className="fixed top-4 left-4 z-50 lg:hidden bg-[#3d3578] text-white hover:bg-[#4a41a0] shadow-lg rounded-xl transition-all duration-200 active:scale-95"
        onClick={() => setMobileOpen(!mobileOpen)}
        aria-label="Toggle Navigation Menu"
      >
        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </Button>

      {/* Sidebar */}
      <aside
        className={cn(
<<<<<<< HEAD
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
=======
          "fixed left-0 top-0 z-40 h-screen w-64 transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] flex flex-col bg-[#3d3578] text-white border-r border-white/10 shadow-2xl",
          mobileOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full lg:translate-x-0",
          className
        )}
      >
        {/* Subtle dot-grid pattern overlay for depth */}
        <div 
          className="absolute inset-0 pointer-events-none opacity-[0.03]"
          style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, white 1px, transparent 0)`,
            backgroundSize: '24px 24px',
          }}
        />

        {/* Top Gradient Glow */}
        <div className="absolute top-0 right-0 h-64 w-64 bg-primary/10 blur-[100px] -z-10 opacity-50 pointer-events-none" />

        {/* Logo Header */}
        <div className="relative flex h-20 items-center justify-between border-b border-white/10 px-5 shrink-0 bg-[#594fb6]/20 overflow-hidden">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-[#594fb6]/80 text-white font-black text-xl shadow-lg shadow-[#594fb6]/30 transition-all duration-300 group-hover:scale-105 group-hover:shadow-[#594fb6]/40 overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent" />
              <span className="relative z-10">O</span>
            </div>
            <div className="flex flex-col">
              <span className="text-base font-black tracking-tight leading-tight">
                Ofijan
              </span>
              <span className="text-[10px] font-medium text-white/40 uppercase tracking-[0.2em] leading-tight">
                CMS Platform
              </span>
            </div>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="text-white/40 hover:text-white hover:bg-white/10 rounded-xl h-8 w-8 lg:hidden transition-all duration-200"
            onClick={() => setMobileOpen(false)}
>>>>>>> 56981271b18848e6edaa4151cd4d5de509253ab4
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

<<<<<<< HEAD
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
=======
        {/* Search Bar */}
        <div className="shrink-0 px-3 pt-4 pb-2">
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-white/30 pointer-events-none transition-colors duration-200 group-focus-within:text-white/50" />
            <input
              ref={searchRef}
              type="text"
              placeholder="Search menu..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-9 pl-9 pr-8 rounded-xl bg-white/[0.06] border border-white/[0.06] text-white/80 text-xs placeholder:text-white/25 outline-none transition-all duration-200 focus:bg-white/[0.08] focus:border-white/[0.12] focus:shadow-[inset_0_1px_2px_rgba(0,0,0,0.1)]"
            />
            <kbd className="absolute right-3 top-1/2 -translate-y-1/2 hidden sm:flex items-center gap-0.5 h-5 px-1.5 rounded-md bg-white/[0.06] border border-white/[0.06] text-[10px] font-medium text-white/25 pointer-events-none">
              <Command className="h-2.5 w-2.5" />K
            </kbd>
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 sm:right-10 text-white/30 hover:text-white/60 transition-colors"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-3 sidebar-scrollbar">
          <OpenItemProvider searchQuery={searchQuery}>
            {searchQuery && !hasMatchingItems(menuConfig, searchQuery) ? (
              <SearchEmptyResult searchQuery={searchQuery} />
            ) : (
              menuConfig.map((section, index) => (
                <SidebarSection
                  key={index}
                  section={section}
                  searchQuery={searchQuery}
                  isLastSection={index === menuConfig.length - 1}
                />
              ))
            )}
          </OpenItemProvider>
        </nav>

        {/* User Info & Logout Footer */}
        <div className="relative shrink-0 p-4 border-t border-white/10 bg-[#594fb6]/10 backdrop-blur-sm">
          {user && (
            <div className="flex items-center gap-3 p-2.5 rounded-[1rem] bg-white/[0.03] border border-white/5 group transition-all duration-200 hover:bg-white/[0.06] hover:border-white/10">
              <div className="relative flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-primary to-[#594fb6]/70 text-white text-sm font-bold shadow-lg ring-2 ring-white/[0.08] group-hover:ring-white/20 transition-all duration-300 shrink-0 overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent" />
                <span className="relative z-10">{safeRender(user.name).charAt(0).toUpperCase()}</span>
              </div>
              <div className="flex-1 overflow-hidden min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-semibold text-white/90">{safeRender(user.name)}</p>
                  <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.5)] shrink-0 animate-pulse" />
                </div>
                <p className="truncate text-[10px] text-white/35 uppercase tracking-[0.15em] font-medium">
                  {typeof user.role === "string" 
                    ? user.role 
                    : safeRender((user.role as any)?.name || (user.role as any)?.slug || "User")}
                </p>
>>>>>>> 56981271b18848e6edaa4151cd4d5de509253ab4
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={logout}
<<<<<<< HEAD
                className="text-slate-400 hover:text-red-600 hover:bg-red-50 h-9 w-9 rounded-lg transition-all duration-300"
=======
                className="text-white/25 hover:text-red-400 hover:bg-red-400/10 h-8 w-8 rounded-lg transition-all duration-200 shrink-0 active:scale-90"
>>>>>>> 56981271b18848e6edaa4151cd4d5de509253ab4
                title="Logout"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Backdrop Overlay */}
      {mobileOpen && (
        <div
<<<<<<< HEAD
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm lg:hidden transition-all duration-300"
          onClick={() => setCollapsed(true)}
=======
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden animate-in duration-300"
          onClick={() => setMobileOpen(false)}
>>>>>>> 56981271b18848e6edaa4151cd4d5de509253ab4
        />
      )}
    </>
  );
});

/** Check if any sidebar item matches the search query */
function hasMatchingItems(config: SidebarConfig, query: string): boolean {
  const q = query.toLowerCase();
  return config.some(section =>
    section.groups.some(group =>
      group.items.some(item => {
        if (item.title.toLowerCase().includes(q)) return true;
        if (item.children) {
          return item.children.some(child => child.title.toLowerCase().includes(q));
        }
        return false;
      })
    )
  );
}

/** Search empty result component */
function SearchEmptyResult({ searchQuery }: { searchQuery: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
      <Search className="h-8 w-8 text-white/[0.07] mb-3" />
      <p className="text-sm text-white/30 font-medium">No results for "{searchQuery}"</p>
      <p className="text-xs text-white/15 mt-1">Try a different search term</p>
    </div>
  );
}
