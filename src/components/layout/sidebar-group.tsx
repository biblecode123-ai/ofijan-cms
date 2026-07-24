"use client";

import { SidebarItem } from "./sidebar-item";
import { SidebarGroup as SidebarGroupType } from "./sidebar-types";
import { cn } from "@/lib/utils";

interface SidebarGroupProps {
  group: SidebarGroupType;
  collapsed: boolean;
  searchQuery?: string;
}

export function SidebarGroup({ group, collapsed, searchQuery }: SidebarGroupProps) {
  if (collapsed) {
    // When collapsed, show all items without group title
    return (
      <div className="flex flex-col gap-1">
        {group.items.map((item) => (
          <SidebarItem
            key={item.href}
            title={item.title}
            href={item.href}
            icon={item.icon}
            collapsed={collapsed}
            badge={item.badge}
            children={item.children}
            searchQuery={searchQuery}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="mb-5">
      {group.title && (
        <div className="mb-2.5 px-3 flex items-center gap-3">
          <h3 className="text-[10px] font-semibold uppercase tracking-[0.15em] text-white/35">
            {group.title}
          </h3>
          <div className="flex-1 h-px bg-white/[0.04]" />
        </div>
      )}
      <div className="flex flex-col gap-0.5">
        {group.items.map((item) => (
          <SidebarItem
            key={item.href}
            title={item.title}
            href={item.href}
            icon={item.icon}
            collapsed={collapsed}
            badge={item.badge}
            children={item.children}
            searchQuery={searchQuery}
          />
        ))}
      </div>
    </div>
  );
}
