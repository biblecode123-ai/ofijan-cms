"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { SidebarItem } from "./sidebar-item";
import { SidebarGroup as SidebarGroupType } from "./sidebar-types";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronRight } from "lucide-react";

interface SidebarGroupProps {
  group: SidebarGroupType;
  collapsed: boolean;
}

export function SidebarGroup({ group, collapsed }: SidebarGroupProps) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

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
      <div className="flex flex-col gap-1 py-2">
        {group.items.map((item) => (
          <SidebarItem key={item.href} title={item.title} href={item.href}
            icon={item.icon} collapsed={collapsed} badge={item.badge}
            children={item.children} />
        ))}
      </div>
    );
  }

  return (
    <div className="mb-4">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="mb-2 w-full flex items-center justify-between px-4 py-2 group/title transition-all duration-200 hover:bg-white/5 rounded-lg"
      >
        <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/30 group-hover/title:text-white/50 transition-colors">
          {group.title}
        </h3>
        <ChevronRight 
          className={cn(
            "h-3.5 w-3.5 text-white/20 transition-transform duration-300 ease-in-out",
            isOpen && "rotate-90"
          )} 
        />
      </button>
      
      <div 
        className={cn(
          "overflow-hidden transition-all duration-300 ease-in-out",
          isOpen ? "max-h-[1000px] opacity-100" : "max-h-0 opacity-0"
        )}
      >
        <div className="flex flex-col gap-1 pb-2">
          {group.items.map((item) => (
            <SidebarItem key={item.href} title={item.title} href={item.href}
              icon={item.icon} collapsed={collapsed} badge={item.badge}
              children={item.children} />
          ))}
        </div>
      </div>
    </div>
  );
}
