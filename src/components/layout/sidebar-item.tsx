"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LucideIcon, ChevronDown, ChevronRight } from "lucide-react";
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
  const [isOpen, setIsOpen] = useState(false);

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
            "group relative flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-300 ease-in-out",
            isChildActive
              ? "bg-gradient-to-r from-white/15 to-white/5 text-white shadow-lg shadow-white/5 border border-white/10"
              : "text-white/60 hover:bg-white/5 hover:text-white/90 border border-transparent",
            collapsed && "justify-center px-0 w-12 h-12 mx-auto"
          )}
          title={collapsed ? title : undefined}
        >
          {isChildActive && !collapsed && (
            <div className="absolute left-0 top-1/2 -translate-y-1/2 h-8 w-1 rounded-r-full bg-gradient-to-b from-white/60 to-white/30 shadow-[0_0_12px_rgba(255,255,255,0.3)]" />
          )}
          <div className={cn(
            "relative flex items-center justify-center rounded-lg transition-all duration-300",
            isChildActive 
              ? "bg-white/20 p-2.5" 
              : "bg-white/5 p-2.5 group-hover:bg-white/10"
          )}>
            <Icon className={cn(
              "h-4.5 w-4.5 shrink-0 transition-transform duration-300",
              isChildActive ? "text-white" : "text-white/70 group-hover:text-white",
              "group-hover:scale-110"
            )} />
          </div>
          {!collapsed && (
            <>
              <span className="flex-1 text-left">{title}</span>
              <ChevronRight
                className={cn(
                  "h-4 w-4 shrink-0 transition-all duration-300 text-white/40",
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
              isExpanded ? "max-h-96 opacity-100 mt-1" : "max-h-0 opacity-0"
            )}
          >
            <div className="ml-4 flex flex-col gap-1 border-l-2 border-white/10 pl-4 py-2">
              {children.map((child, index) => {
                const isChildItemActive = pathname === child.href;
                return (
                  <Link
                    key={child.href}
                    href={child.href}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-lg px-4 py-2.5 text-xs font-medium transition-all duration-200 ease-in-out",
                      isChildItemActive
                        ? "bg-gradient-to-r from-white/15 to-transparent text-white shadow-md border border-white/10"
                        : "text-white/50 hover:text-white/90 hover:bg-white/5 border border-transparent",
                      "hover:translate-x-1"
                    )}
                    style={{ animationDelay: `${index * 50}ms` }}
                  >
                    {isChildItemActive && (
                      <div className="absolute -left-4 top-1/2 -translate-y-1/2 h-6 w-1 rounded-r-full bg-gradient-to-b from-white/70 to-white/40 shadow-[0_0_8px_rgba(255,255,255,0.4)]" />
                    )}
                    <div className={cn(
                      "flex items-center justify-center rounded-md transition-all duration-200",
                      isChildItemActive ? "bg-white/20 p-1.5" : "bg-white/5 p-1.5"
                    )}>
                      <child.icon className={cn(
                        "h-3.5 w-3.5 shrink-0 transition-opacity",
                        isChildItemActive ? "text-white" : "text-white/50 group-hover:text-white/80"
                      )} />
                    </div>
                    <span className="flex-1">{child.title}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <Link
      href={href}
      className={cn(
        "group relative flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-300 ease-in-out",
        isActive
          ? "bg-gradient-to-r from-white/15 to-white/5 text-white shadow-lg shadow-white/5 border border-white/10"
          : "text-white/60 hover:bg-white/5 hover:text-white/90 border border-transparent",
        collapsed && "justify-center px-0 w-12 h-12 mx-auto",
        "hover:translate-x-0.5"
      )}
      title={collapsed ? title : undefined}
    >
      {isActive && !collapsed && (
        <div className="absolute left-0 top-1/2 -translate-y-1/2 h-8 w-1 rounded-r-full bg-gradient-to-b from-white/60 to-white/30 shadow-[0_0_12px_rgba(255,255,255,0.3)]" />
      )}
      <div className={cn(
        "relative flex items-center justify-center rounded-lg transition-all duration-300",
        isActive 
          ? "bg-white/20 p-2.5" 
          : "bg-white/5 p-2.5 group-hover:bg-white/10"
      )}>
        <Icon className={cn(
          "h-4.5 w-4.5 shrink-0 transition-transform duration-300",
          isActive ? "text-white" : "text-white/70 group-hover:text-white",
          "group-hover:scale-110"
        )} />
      </div>
      {!collapsed && (
        <>
          <span className="flex-1">{title}</span>
          {badge && (
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-gradient-to-br from-white/20 to-white/10 text-white px-2 text-[10px] font-bold border border-white/10 shadow-sm">
              {badge}
            </span>
          )}
        </>
      )}
      {isActive && collapsed && (
        <div className="absolute right-0 top-1/2 -translate-y-1/2 h-8 w-1 rounded-l-full bg-gradient-to-b from-white/60 to-white/30 shadow-[0_0_12px_rgba(255,255,255,0.3)]" />
      )}
    </Link>
  );
}
