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
            "group relative flex items-center gap-3 rounded-lg px-4 py-2.5 text-sm font-medium transition-all duration-300 ease-in-out",
            isChildActive
              ? "bg-slate-100 text-slate-900 border border-slate-200 shadow-sm"
              : "text-slate-700 hover:bg-slate-50 hover:text-slate-900 border border-transparent",
            collapsed && "justify-center px-0 w-12 h-12 mx-auto"
          )}
          title={collapsed ? title : undefined}
        >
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
                const isChildItemActive = pathname === child.href;
                return (
                  <Link
                    key={child.href}
                    href={child.href}
                    className={cn(
                      "group relative flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-medium transition-all duration-200 ease-in-out",
                      isChildItemActive
                        ? "bg-slate-100 text-slate-900 border border-slate-200 shadow-sm"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-transparent",
                      "hover:translate-x-0.5"
                    )}
                    style={{ animationDelay: `${index * 50}ms` }}
                  >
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
        "group relative flex items-center gap-3 rounded-lg px-4 py-2.5 text-sm font-medium transition-all duration-300 ease-in-out",
        isActive
          ? "bg-slate-100 text-slate-900 border border-slate-200 shadow-sm"
          : "text-slate-700 hover:bg-slate-50 hover:text-slate-900 border border-transparent",
        collapsed && "justify-center px-0 w-12 h-12 mx-auto",
        "hover:translate-x-0.5"
      )}
      title={collapsed ? title : undefined}
    >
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
      )}
    </Link>
  );
}
