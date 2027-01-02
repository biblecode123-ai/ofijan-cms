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
  subItems?: {
    title: string;
    href: string;
    icon: LucideIcon;
  }[];
  searchQuery?: string;
}

interface OpenItemContextType {
  expandedSet: Set<string>;
  toggleExpanded: (href: string) => void;
  searchQuery: string;
}

const OpenItemContext = createContext<OpenItemContextType>({
  expandedSet: new Set(),
  toggleExpanded: () => {},
  searchQuery: "",
});

export function OpenItemProvider({ children, searchQuery = "" }: { children: React.ReactNode; searchQuery?: string }) {
  const [expandedSet, setExpandedSet] = useState<Set<string>>(new Set());
  const toggleExpanded = useCallback((href: string) => {
    setExpandedSet(prev => {
      const next = new Set(prev);
      if (next.has(href)) next.delete(href);
      else next.add(href);
      return next;
    });
  }, []);
  return (
    <OpenItemContext.Provider value={{ expandedSet, toggleExpanded, searchQuery }}>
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
  const { expandedSet, toggleExpanded, searchQuery: ctxSearchQuery } = useContext(OpenItemContext);
  const searchQuery = propSearchQuery ?? ctxSearchQuery;

  const hasChildren = subItems && subItems.length > 0;

  const matchesSearch = useMemo(() => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    if (title.toLowerCase().includes(q)) return true;
    if (hasChildren) {
      return subItems!.some(child => child.title.toLowerCase().includes(q));
    }
    return false;
  }, [searchQuery, title, hasChildren, subItems]);

  const isRouteMatch = (route: string) => pathname === route || pathname.startsWith(`${route}/`);
  const isActive = isRouteMatch(href) || (hasChildren && subItems!.some(child => isRouteMatch(child.href)));
  const isChildActive = hasChildren && subItems!.some(child => isRouteMatch(child.href));
  const matchingChildren = searchQuery && !title.toLowerCase().includes(searchQuery.toLowerCase())
    ? subItems?.filter(child => child.title.toLowerCase().includes(searchQuery.toLowerCase()) || child.href.toLowerCase().includes(searchQuery.toLowerCase()))
    : subItems;
  const isExpanded = !!hasChildren && (searchQuery ? matchesSearch : (expandedSet.has(href) || isChildActive));

  const handleToggle = useCallback(() => {
    toggleExpanded(href);
  }, [href, toggleExpanded]);

  if (searchQuery && !matchesSearch) {
    return null;
  }

  if (hasChildren) {
    return (
      <div className="flex flex-col">
        <button
          onClick={handleToggle}
          className={cn(
            "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors w-full text-left",
            isChildActive
              ? "text-white bg-white/[0.06]"
              : "text-white/65 hover:text-white hover:bg-white/[0.05]"
          )}
        >
          <Icon className={cn("h-4 w-4 shrink-0", isChildActive ? "text-[#D99A1E]" : "text-white/45 group-hover:text-white/75")} />
          <span className="flex-1">{title}</span>
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 shrink-0 transition-transform duration-150",
              isExpanded ? "rotate-180 text-white/50" : "text-white/25"
            )}
          />
        </button>

        <div
          className={cn(
            "grid transition-all duration-150 ease-out",
            isExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
          )}
        >
          <div className="overflow-hidden">
            <div className="ml-[19px] mt-0.5 mb-1 pl-3 border-l border-white/10 flex flex-col gap-0.5">
              {(matchingChildren ?? []).map((child) => {
                const isChildItemActive = pathname === child.href || pathname.startsWith(`${child.href}/`);
                return (
                  <Link
                    key={child.href}
                    href={child.href}
                    className={cn(
                      "relative flex items-center rounded-md px-2.5 py-1.5 text-xs transition-colors",
                      isChildItemActive
                        ? "text-white font-medium bg-[#594fb6]/25"
                        : "text-white/45 hover:text-white hover:bg-white/[0.04]"
                    )}
                  >
                    {isChildItemActive && (
                      <span className="absolute -left-[13px] top-1/2 -translate-y-1/2 h-3.5 w-[2px] rounded-full bg-[#D99A1E]" />
                    )}
                    <span>{child.title}</span>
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
        "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors",
        isActive
          ? "bg-[#594fb6] text-white"
          : "text-white/65 hover:text-white hover:bg-white/[0.05]"
      )}
    >
      <Icon className={cn("h-4 w-4 shrink-0", isActive ? "text-white" : "text-white/45 group-hover:text-white/75")} />
      <span className="flex-1">{title}</span>
      {badge && (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-md bg-white/10 px-1.5 font-mono text-[10px] text-white/75">
          {badge}
        </span>
      )}
    </Link>
  );
}
