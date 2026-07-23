"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LucideIcon, ChevronDown } from "lucide-react";
import { createContext, useContext, useState, useCallback } from "react";

interface SidebarItemProps {
  title: string;
  href: string;
  icon: LucideIcon;
  collapsed: boolean;
  badge?: string | number;
  children?: {
    title: string;
    href: string;
    icon: LucideIcon;
  }[];
}

const OpenItemContext = createContext<{ openHref: string | null; setOpenHref: (href: string | null) => void }>({
  openHref: null,
  setOpenHref: () => {},
});

export function OpenItemProvider({ children }: { children: React.ReactNode }) {
  const [openHref, setOpenHref] = useState<string | null>(null);
  return (
    <OpenItemContext.Provider value={{ openHref, setOpenHref }}>
      {children}
    </OpenItemContext.Provider>
  );
}

export function SidebarItem({
  title,
  href,
  icon: Icon,
  collapsed,
  badge,
  children,
}: SidebarItemProps) {
  const pathname = usePathname();
  const { openHref, setOpenHref } = useContext(OpenItemContext);
  
  const hasChildren = children && children.length > 0;
  const isActive = pathname === href || (hasChildren && children.some(child => pathname === child.href));
  const isChildActive = hasChildren && children.some(child => pathname.startsWith(child.href));

  const isExpanded = hasChildren && (openHref === href || isChildActive);

  const handleToggle = useCallback(() => {
    setOpenHref(openHref === href ? null : href);
  }, [openHref, href, setOpenHref]);

  if (hasChildren) {
    return (
      <div className="flex flex-col">
        <button
          onClick={handleToggle}
          className={cn(
            "group relative flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200",
            isChildActive
              ? "bg-[#594fb6] text-white shadow-lg"
              : "text-white/70 hover:bg-[#594fb6]/30 hover:text-white",
            collapsed && "justify-center px-0 w-12 h-12 mx-auto"
          )}
          title={collapsed ? title : undefined}
        >
          {isChildActive && !collapsed && (
            <div className="absolute left-0 top-1/4 h-1/2 w-1 rounded-r-full bg-primary shadow-[0_0_10px_rgba(var(--primary),0.5)]" />
          )}
          <Icon className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover:scale-110" />
          {!collapsed && (
            <>
              <span className="flex-1 text-left">{title}</span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 transition-transform duration-300 opacity-50",
                  isExpanded && "rotate-180"
                )}
              />
            </>
          )}
        </button>
        
        {/* Nested Children */}
        {!collapsed && isExpanded && (
          <div className="ml-9 mt-1 flex flex-col gap-1 border-l border-white/5 pl-2">
            {children.map((child) => {
              const isChildItemActive = pathname === child.href;
              return (
                <Link
                  key={child.href}
                  href={child.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-all duration-200",
                    isChildItemActive
                      ? "text-white bg-[#594fb6]/30"
                      : "text-white/60 hover:text-white hover:bg-[#594fb6]/20"
                  )}
                >
                  <span>{child.title}</span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <Link
      href={href}
      className={cn(
        "group relative flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200",
        isActive
          ? "bg-[#594fb6] text-white shadow-lg"
          : "text-white/70 hover:bg-[#594fb6]/30 hover:text-white",
        collapsed && "justify-center px-0 w-12 h-12 mx-auto"
      )}
      title={collapsed ? title : undefined}
    >
      {isActive && !collapsed && (
        <div className="absolute left-0 top-1/4 h-1/2 w-1 rounded-r-full bg-white/30" />
      )}
      <Icon className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover:scale-110" />
      {!collapsed && (
        <>
          <span className="flex-1">{title}</span>
          {badge && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white/20 text-white px-1.5 text-[10px] font-bold">
              {badge}
            </span>
          )}
        </>
      )}
      {isActive && collapsed && (
        <div className="absolute right-0 top-1/4 h-1/2 w-1 rounded-l-full bg-white/30" />
      )}
    </Link>
  );
}
