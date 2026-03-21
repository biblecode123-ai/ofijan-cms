"use client";

import { SidebarItem } from "./sidebar-item";
import { SidebarGroup as SidebarGroupType } from "./sidebar-types";
import { cn } from "@/lib/utils";

interface SidebarGroupProps {
  group: SidebarGroupType;
  collapsed: boolean;
}

export function SidebarGroup({ group, collapsed }: SidebarGroupProps) {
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
          />
        ))}
      </div>
    );
  }

  return (
    <div className="mb-6">
      {!collapsed && (
        <h3 className="mb-3 px-4 text-[10px] font-bold uppercase tracking-[0.2em] text-white/30">
          {group.title}
        </h3>
      )}
      <div className="flex flex-col gap-1.5">
        {group.items.map((item) => (
          <SidebarItem
            key={item.href}
            title={item.title}
            href={item.href}
            icon={item.icon}
            collapsed={collapsed}
            badge={item.badge}
            children={item.children}
          />
        ))}
      </div>
    </div>
  );
}
