"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { SidebarItem } from "./sidebar-item";
import { SidebarGroup as SidebarGroupType } from "./sidebar-types";
import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";

interface SidebarGroupProps {
  group: SidebarGroupType;
  collapsed: boolean;
}

export function SidebarGroup({ group, collapsed }: SidebarGroupProps) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(true);

  useEffect(() => {
    const hasActiveItem = group.items.some(item => 
      pathname === item.href || 
      (item.children && item.children.some(child => pathname === child.href))
    );
    if (hasActiveItem) {
      setIsOpen(true);
    }
  }, [pathname, group.items]);

  if (collapsed) {
    return (
      <div className="flex flex-col gap-0.5">
        {group.items.map((item) => (
          <SidebarItem key={item.href} title={item.title} href={item.href}
            icon={item.icon} collapsed={collapsed} badge={item.badge}
            children={item.children} />
        ))}
      </div>
    );
  }

  return (
    <div className="mb-5">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="mb-2 w-full flex items-center justify-between px-4 py-1 group/title"
      >
        <h3 className="text-[9px] font-bold uppercase tracking-[0.15em] text-white/25 group-hover/title:text-white/40 transition-colors">
          {group.title}
        </h3>
        <ChevronDown 
          className={cn(
            "h-3 w-3 text-white/20 transition-transform duration-200",
            isOpen && "rotate-180"
          )} 
        />
      </button>
      
      {isOpen && (
        <div className="flex flex-col gap-0.5">
          {group.items.map((item) => (
            <SidebarItem key={item.href} title={item.title} href={item.href}
              icon={item.icon} collapsed={collapsed} badge={item.badge}
              children={item.children} />
          ))}
        </div>
      )}
    </div>
  );
}
