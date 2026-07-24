"use client";

import { SidebarGroup } from "./sidebar-group";
import { SidebarSection as SidebarSectionType } from "./sidebar-types";
import { cn } from "@/lib/utils";

interface SidebarSectionProps {
  section: SidebarSectionType;
  collapsed: boolean;
  searchQuery?: string;
  isLastSection?: boolean;
}

export function SidebarSection({ section, collapsed, searchQuery, isLastSection }: SidebarSectionProps) {
  return (
    <div className={cn(!isLastSection && "mb-1")}>
      {section.groups.map((group, index) => (
        <SidebarGroup key={index} group={group} collapsed={collapsed} searchQuery={searchQuery} />
      ))}
      {!isLastSection && !collapsed && (
        <div className="mx-3 my-1.5 h-px bg-white/[0.04]" />
      )}
    </div>
  );
}
