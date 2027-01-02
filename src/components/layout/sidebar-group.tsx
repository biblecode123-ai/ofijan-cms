"use client";

import { SidebarItem } from "./sidebar-item";
import { SidebarGroup as SidebarGroupType } from "./sidebar-types";

interface SidebarGroupProps {
  group: SidebarGroupType;
  searchQuery?: string;
}

export function SidebarGroup({ group, searchQuery }: SidebarGroupProps) {
  return (
    <div className="mb-4">
      {group.title && !group.items.some(item => item.title.toLowerCase() === group.title.toLowerCase()) && (
        <div className="mb-1.5 px-2.5">
          <h3 className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-white/30">
            {group.title}
          </h3>
        </div>
      )}
      <div className="flex flex-col gap-0.5">
        {group.items.map((item, index) => (
          <SidebarItem
            key={`${item.href}-${index}`}
            title={item.title}
            href={item.href}
            icon={item.icon}
            badge={item.badge}
            subItems={item.children}
            searchQuery={searchQuery}
          />
        ))}
      </div>
    </div>
  );
}
