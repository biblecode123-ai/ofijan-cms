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

  const isExpanded = hasChildren && (isOpen || isChildActive);

  if (hasChildren) {
    return (
      <div className="flex flex-col">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className={cn(
            "group relative flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-all duration-200",
            isChildActive
              ? "bg-white/10 text-white shadow-sm"
              : "text-white/60 hover:bg-white/5 hover:text-white/90",
            collapsed && "justify-center px-0 w-12 h-12 mx-auto"
          )}
          title={collapsed ? title : undefined}
        >
          {isChildActive && !collapsed && (
            <div className="absolute left-0 top-1/3 h-1/3 w-0.5 rounded-r-full bg-white/40" />
          )}
          <Icon className="h-4.5 w-4.5 shrink-0 transition-transform duration-200 group-hover:scale-110" />
          {!collapsed && (
            <>
              <span className="flex-1 text-left">{title}</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 shrink-0 transition-transform duration-300 text-white/30",
                  isExpanded && "rotate-180"
                )}
              />
            </>
          )}
        </button>

        {/* Nested Children */}
        {!collapsed && isExpanded && (
          <div className="ml-3 mt-0.5 flex flex-col gap-0.5 border-l border-white/10 pl-2">
            {children.map((child) => {
              const isChildItemActive = pathname === child.href;
              return (
                <Link
                  key={child.href}
                  href={child.href}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-150",
                    isChildItemActive
                      ? "text-white bg-white/10"
                      : "text-white/40 hover:text-white/80 hover:bg-white/5"
                  )}
                >
                  {isChildItemActive && (
                    <div className="absolute -left-2.5 top-1/3 h-1/3 w-0.5 rounded-r-full bg-white/60" />
                  )}
                  <child.icon className="h-3.5 w-3.5 shrink-0 opacity-50 group-hover:opacity-80 transition-opacity" />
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
        "group relative flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-all duration-200",
        isActive
          ? "bg-white/10 text-white shadow-sm"
          : "text-white/60 hover:bg-white/5 hover:text-white/90",
        collapsed && "justify-center px-0 w-12 h-12 mx-auto"
      )}
      title={collapsed ? title : undefined}
    >
      {isActive && !collapsed && (
        <div className="absolute left-0 top-1/3 h-1/3 w-0.5 rounded-r-full bg-white/40" />
      )}
      <Icon className="h-4.5 w-4.5 shrink-0 transition-transform duration-200 group-hover:scale-110" />
      {!collapsed && (
        <>
          <span className="flex-1">{title}</span>
          {badge && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white/15 text-white px-1.5 text-[10px] font-bold">
              {badge}
            </span>
          )}
        </>
      )}
      {isActive && collapsed && (
        <div className="absolute right-0 top-1/3 h-1/3 w-0.5 rounded-l-full bg-white/40" />
      )}
    </Link>
  );
}
