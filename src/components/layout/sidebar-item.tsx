"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LucideIcon, ChevronDown } from "lucide-react";
import { createContext, useContext, useState, useCallback, useMemo } from "react";

interface SidebarItemProps {
  title: string;
  href: string;
  icon: LucideIcon;
  badge?: string | number;
  /** Nested nav entries. Named subItems (not React's reserved `children` prop). */
  subItems?: {
    title: string;
    href: string;
    icon: LucideIcon;
  }[];
  searchQuery?: string;
}

interface OpenItemContextType {
  collapsedSet: Set<string>;
  toggleCollapsed: (href: string) => void;
  searchQuery: string;
}

const OpenItemContext = createContext<OpenItemContextType>({
  collapsedSet: new Set(),
  toggleCollapsed: () => {},
  searchQuery: "",
});

export function OpenItemProvider({ children, searchQuery = "" }: { children: React.ReactNode; searchQuery?: string }) {
  const [collapsedSet, setCollapsedSet] = useState<Set<string>>(new Set());
  const toggleCollapsed = useCallback((href: string) => {
    setCollapsedSet(prev => {
      const next = new Set(prev);
      if (next.has(href)) {
        next.delete(href);
      } else {
        next.add(href);
      }
      return next;
    });
  }, []);
  return (
    <OpenItemContext.Provider value={{ collapsedSet, toggleCollapsed, searchQuery }}>
      {children}
    </OpenItemContext.Provider>
  );
}

export function SidebarItem({
  title,
  href,
  icon: Icon,
  badge,
  subItems,
  searchQuery: propSearchQuery,
}: SidebarItemProps) {
  const pathname = usePathname();
  const { collapsedSet, toggleCollapsed, searchQuery: ctxSearchQuery } = useContext(OpenItemContext);
  const searchQuery = propSearchQuery ?? ctxSearchQuery;
  
  const hasChildren = subItems && subItems.length > 0;
  
  // Check if this item or any child matches search
  const matchesSearch = useMemo(() => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    if (title.toLowerCase().includes(q)) return true;
    if (hasChildren) {
      return subItems!.some(child => child.title.toLowerCase().includes(q));
    }
    return false;
  }, [searchQuery, title, hasChildren, subItems]);

  const isActive = pathname === href || (hasChildren && subItems!.some(child => pathname === child.href));
  const isChildActive = hasChildren && subItems!.some(child => pathname.startsWith(child.href));

  // Auto-expand if searching and matches
  const isExpanded = hasChildren && (searchQuery ? matchesSearch : !collapsedSet.has(href));

  const handleToggle = useCallback(() => {
    toggleCollapsed(href);
  }, [href, toggleCollapsed]);

  // Don't render if doesn't match search
  if (searchQuery && !matchesSearch) {
    return null;
  }

  if (hasChildren) {
    return (
      <div className="flex flex-col">
        <button
          onClick={handleToggle}
          className={cn(
<<<<<<< HEAD
            "group relative flex items-center gap-3 rounded-lg px-4 py-2.5 text-sm font-medium transition-all duration-300 ease-in-out",
            isChildActive
              ? "bg-slate-100 text-slate-900 border border-slate-200 shadow-sm"
              : "text-slate-700 hover:bg-slate-50 hover:text-slate-900 border border-transparent",
            collapsed && "justify-center px-0 w-12 h-12 mx-auto"
=======
            "group relative flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-sm font-medium transition-all duration-150 ease-out w-full text-left",
            isChildActive
              ? "bg-[#594fb6]/20 text-white"
              : "text-white/65 hover:text-white hover:bg-white/[0.04]"
>>>>>>> 56981271b18848e6edaa4151cd4d5de509253ab4
          )}
        >
<<<<<<< HEAD
          <div className={cn(
            "relative flex items-center justify-center rounded-md transition-all duration-300",
            isChildActive 
              ? "bg-slate-200 p-2" 
              : "bg-slate-100 p-2 group-hover:bg-slate-150"
          )}>
            <Icon className={cn(
              "h-4.5 w-4.5 shrink-0 transition-transform duration-300",
              isChildActive ? "text-slate-700" : "text-slate-600 group-hover:text-slate-700",
              "group-hover:scale-110"
            )} />
          </div>
          {!collapsed && (
            <>
              <span className="flex-1 text-left text-slate-700">{title}</span>
              <ChevronRight
                className={cn(
                  "h-4 w-4 shrink-0 transition-all duration-300 text-slate-300",
                  isExpanded && "rotate-90"
                )}
              />
            </>
          )}
        </button>

        {/* Nested Children with smooth animation */}
        {!collapsed && (
          <div 
            className={cn(
              "overflow-hidden transition-all duration-300 ease-in-out",
              isExpanded ? "max-h-96 opacity-100 mt-1.5" : "max-h-0 opacity-0"
            )}
          >
            <div className="ml-3 flex flex-col gap-1 border-l-2 border-slate-300 pl-3 py-1">
              {children.map((child, index) => {
=======
          {/* Active indicator pill */}
          {isChildActive && (
            <div className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.25)]" />
          )}
          
          {/* Icon with subtle container */}
          <div className={cn(
            "flex h-7 w-7 items-center justify-center rounded-lg transition-all duration-150 shrink-0",
            isChildActive 
              ? "bg-[#594fb6] text-white shadow-sm" 
              : "text-white/60 group-hover:text-white/80 group-hover:bg-white/[0.06]"
          )}>
            <Icon className="h-4 w-4 transition-transform duration-150 group-hover:scale-105" />
          </div>
          
          <span className="flex-1 text-left text-[13px]">{title}</span>
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 shrink-0 transition-all duration-200 ease-[cubic-bezier(0.4,0,0.2,1)]",
              isExpanded ? "rotate-180 text-white/50" : "text-white/25"
            )}
          />
        </button>
        
        {/* Nested Children */}
        <div
          className={cn(
            "grid transition-all duration-200 ease-[cubic-bezier(0.4,0,0.2,1)]",
            isExpanded 
              ? "grid-rows-[1fr] opacity-100 mt-0.5" 
              : "grid-rows-[0fr] opacity-0"
          )}
        >
          <div className="overflow-hidden">
            <div className="relative ml-6 pl-3 border-l border-white/[0.06] flex flex-col gap-0.5 py-0.5">
              {/* Connecting line top dot */}
              <div className="absolute left-0 top-[18px] -translate-x-1/2 h-1.5 w-1.5 rounded-full bg-white/[0.06]" />
              
              {subItems.map((child, childIdx) => {
>>>>>>> 56981271b18848e6edaa4151cd4d5de509253ab4
                const isChildItemActive = pathname === child.href;
                const isLastChild = childIdx === subItems.length - 1;
                return (
                  <Link
                    key={child.href}
                    href={child.href}
                    className={cn(
<<<<<<< HEAD
                      "group relative flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-medium transition-all duration-200 ease-in-out",
                      isChildItemActive
                        ? "bg-slate-100 text-slate-900 border border-slate-200 shadow-sm"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-transparent",
                      "hover:translate-x-0.5"
=======
                      "relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-all duration-150",
                      isChildItemActive
                        ? "text-white bg-[#594fb6]/20"
                        : "text-white/50 hover:text-white hover:bg-white/[0.04]"
>>>>>>> 56981271b18848e6edaa4151cd4d5de509253ab4
                    )}
                  >
<<<<<<< HEAD
                    <div className={cn(
                      "flex items-center justify-center rounded transition-all duration-200",
                      isChildItemActive ? "bg-slate-200 p-1" : "bg-slate-100 p-1"
                    )}>
                      <child.icon className={cn(
                        "h-3 w-3 shrink-0 transition-colors",
                        isChildItemActive ? "text-slate-700" : "text-slate-500 group-hover:text-slate-600"
                      )} />
                    </div>
                    <span className="flex-1">{child.title}</span>
=======
                    {isChildItemActive && (
                      <div className="absolute -left-3 top-1/2 -translate-y-1/2 h-1 w-1 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.4)]" />
                    )}
                    <span>{child.title}</span>
>>>>>>> 56981271b18848e6edaa4151cd4d5de509253ab4
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Link
      href={href}
      className={cn(
<<<<<<< HEAD
        "group relative flex items-center gap-3 rounded-lg px-4 py-2.5 text-sm font-medium transition-all duration-300 ease-in-out",
        isActive
          ? "bg-slate-100 text-slate-900 border border-slate-200 shadow-sm"
          : "text-slate-700 hover:bg-slate-50 hover:text-slate-900 border border-transparent",
        collapsed && "justify-center px-0 w-12 h-12 mx-auto",
        "hover:translate-x-0.5"
=======
        "group relative flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-sm font-medium transition-all duration-150 ease-out",
        isActive
          ? "bg-[#594fb6]/20 text-white"
          : "text-white/65 hover:text-white hover:bg-white/[0.04]"
>>>>>>> 56981271b18848e6edaa4151cd4d5de509253ab4
      )}
    >
<<<<<<< HEAD
      <div className={cn(
        "relative flex items-center justify-center rounded-md transition-all duration-300",
        isActive 
          ? "bg-slate-200 p-2" 
          : "bg-slate-100 p-2 group-hover:bg-slate-150"
      )}>
        <Icon className={cn(
          "h-4.5 w-4.5 shrink-0 transition-transform duration-300",
          isActive ? "text-slate-700" : "text-slate-600 group-hover:text-slate-700",
          "group-hover:scale-110"
        )} />
      </div>
      {!collapsed && (
        <>
          <span className="flex-1 text-slate-700">{title}</span>
          {badge && (
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-slate-100 text-slate-600 px-2 text-[10px] font-semibold border border-slate-200 shadow-sm">
              {badge}
            </span>
          )}
        </>
=======
      {/* Active indicator pill */}
      {isActive && (
        <div className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.25)]" />
      )}
      
      {/* Icon with subtle container */}
      <div className={cn(
        "flex h-7 w-7 items-center justify-center rounded-lg transition-all duration-150 shrink-0",
        isActive 
          ? "bg-[#594fb6] text-white shadow-sm" 
          : "text-white/60 group-hover:text-white/80 group-hover:bg-white/[0.06]"
      )}>
        <Icon className="h-4 w-4 transition-transform duration-150 group-hover:scale-105" />
      </div>
      
      <span className="flex-1 text-[13px]">{title}</span>
      {badge && (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white/10 text-white/80 px-1.5 text-[10px] font-semibold">
          {badge}
        </span>
>>>>>>> 56981271b18848e6edaa4151cd4d5de509253ab4
      )}
    </Link>
  );
}
