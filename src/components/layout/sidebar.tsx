"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { memo, useState, useEffect, useRef } from "react";
import { getRobustRoleSlug } from "@/lib/utils";
import { safeRender } from "@/lib/utils/safe-render";
import { useAuthStore } from "@/store/auth-store";
import { Menu, LogOut, X, Search } from "lucide-react";
import { SidebarSection } from "./sidebar-section";
import { OpenItemProvider } from "./sidebar-item";
import {
  adminSidebarConfig,
  encoderSidebarConfig,
  teacherSidebarConfig,
  studentSidebarConfig,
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

  useEffect(() => {
    setMobileOpen(false);
    setSearchQuery("");
  }, [pathname]);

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

  // One shared sidebar renderer; role-aware data keeps each workspace scoped.
  const menuByRole: Record<string, SidebarConfig> = {
    admin: adminSidebarConfig,
    teacher: teacherSidebarConfig,
    student: studentSidebarConfig,
    encoder: encoderSidebarConfig,
    promoter: promoterSidebarConfig,
  };
  const menuConfig = menuByRole[userRole] ?? [];

  return (
    <>
      <button
        type="button"
        className="fixed top-3 left-3 z-50 lg:hidden flex h-10 w-10 items-center justify-center rounded-lg bg-[#14122B] text-white shadow-md"
        onClick={() => setMobileOpen(!mobileOpen)}
        aria-label="Toggle navigation menu"
      >
        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      <aside
        className={[
          "fixed left-0 top-0 z-40 h-screen w-64 transition-transform duration-200 ease-out flex flex-col bg-[#14122B] text-white shadow-xl",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
          className || "",
        ].join(" ")}
      >
        {/* Wordmark */}
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5 shrink-0">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#D99A1E] text-[#14122B] font-display text-lg font-extrabold">
              O
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-[17px] font-semibold tracking-[-0.02em] text-white">
                Ofijan
              </span>
              <span className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.16em] text-white/40">
                Workspace
              </span>
            </span>
          </Link>
          <button
            type="button"
            className="text-white/50 hover:text-white lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search */}
        <div className="shrink-0 px-3 pt-4 pb-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-white/35 pointer-events-none" />
            <input
              ref={searchRef}
              type="text"
              placeholder="Find a page"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-9 pl-9 pr-10 rounded-lg bg-white/[0.06] border border-white/10 text-white text-xs placeholder:text-white/35 outline-none transition-colors focus:border-white/25 focus:bg-white/[0.09]"
            />
            <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 hidden sm:flex items-center h-5 px-1.5 rounded bg-white/[0.06] font-mono text-[9.5px] text-white/35 pointer-events-none">
              ⌘K
            </kbd>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-2 sidebar-scrollbar">
          <OpenItemProvider searchQuery={searchQuery}>
            {!menuConfig.length ? (
              <div className="px-3 py-8 text-center">
                <p className="text-sm text-white/60">Workspace unavailable</p>
                <p className="mt-1 text-xs text-white/35">Your account role could not be identified. Please sign in again or contact an administrator.</p>
              </div>
            ) : searchQuery && !hasMatchingItems(menuConfig, searchQuery) ? (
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

        {/* Account */}
        <div className="shrink-0 p-3 border-t border-white/10">
          {user && (
            <div className="flex items-center gap-3 rounded-lg bg-white/[0.04] p-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#594fb6] text-white text-sm font-semibold shrink-0">
                {safeRender(user.name).charAt(0).toUpperCase()}
              </span>
              <div className="flex-1 overflow-hidden min-w-0">
                <p className="truncate text-[13px] font-semibold text-white/90">{safeRender(user.name)}</p>
                <p className="truncate font-mono text-[9.5px] uppercase tracking-[0.12em] text-white/40">
                  {typeof user.role === "string"
                    ? user.role
                    : safeRender((user.role as any)?.name || (user.role as any)?.slug || "User")}
                </p>
              </div>
              <button
                type="button"
                onClick={logout}
                className="flex h-8 w-8 items-center justify-center rounded-md text-white/40 hover:text-white hover:bg-white/10 transition-colors shrink-0"
                title="Log out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#14122B]/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
    </>
  );
});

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

function SearchEmptyResult({ searchQuery }: { searchQuery: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
      <p className="text-sm text-white/50">No page matches “{searchQuery}”</p>
      <p className="text-xs text-white/30 mt-1">Try a shorter word.</p>
    </div>
  );
}
