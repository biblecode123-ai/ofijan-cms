"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LucideIcon, ChevronDown } from "lucide-react";
import { useState } from "react";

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

export function SidebarItem({
  title,
  href,
  icon: Icon,
  collapsed,
  badge,
  children,
}: SidebarItemProps) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(true);
  
  const hasChildren = children && children.length > 0;
  const isActive = pathname === href || (hasChildren && children.some(child => pathname === child.href));
  const isChildActive = hasChildren && children.some(child => pathname.startsWith(child.href));

  // Auto-expand if any child is active
  const isExpanded = hasChildren && (isOpen || isChildActive);

  if (hasChildren) {
    return (
      <div className="flex flex-col">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className={cn(
            "group relative flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200",
            isChildActive
              ? "bg-white/10 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]"
              : "text-white/50 hover:bg-white/5 hover:text-white",
            collapsed && "justify-center px-0 w-12 h-12 mx-auto"
          )}
          title={collapsed ? title : undefined}
        >
          {isChildActive && !collapsed && (
            <div className="absolute left-0 top-1/4 h-1/2 w-1 rounded-r-full bg-primary shadow-[0_0_10px_rgba(var(--primary),0.5)]" />
          )}
          <Icon className={cn(
            "h-5 w-5 shrink-0 transition-transform duration-200 group-hover:scale-110",
            isChildActive ? "text-primary" : "text-inherit"
          )} />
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
                      ? "text-primary bg-primary/10 shadow-[inset_0_1px_1px_rgba(255,255,255,0.05)]"
                      : "text-white/40 hover:text-white hover:bg-white/5"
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
          ? "bg-white/10 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]"
          : "text-white/50 hover:bg-white/5 hover:text-white",
        collapsed && "justify-center px-0 w-12 h-12 mx-auto"
      )}
      title={collapsed ? title : undefined}
    >
      {isActive && !collapsed && (
        <div className="absolute left-0 top-1/4 h-1/2 w-1 rounded-r-full bg-primary shadow-[0_0_10px_rgba(var(--primary),0.5)]" />
      )}
      <Icon className={cn(
        "h-5 w-5 shrink-0 transition-transform duration-200 group-hover:scale-110",
        isActive ? "text-primary" : "text-inherit"
      )} />
      {!collapsed && (
        <>
          <span className="flex-1">{title}</span>
          {badge && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary/20 text-primary px-1.5 text-[10px] font-bold">
              {badge}
            </span>
          )}
        </>
      )}
      {isActive && collapsed && (
        <div className="absolute right-0 top-1/4 h-1/2 w-1 rounded-l-full bg-primary" />
      )}
    </Link>
  );
}
