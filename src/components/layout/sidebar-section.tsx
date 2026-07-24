"use client";

import { SidebarGroup } from "./sidebar-group";
import { SidebarSection as SidebarSectionType } from "./sidebar-types";
import { cn } from "@/lib/utils";

interface SidebarSectionProps {
  section: SidebarSectionType;
  searchQuery?: string;
  isLastSection?: boolean;
}

export function SidebarSection({ section, searchQuery, isLastSection }: SidebarSectionProps) {
  return (
    <div className={cn(!isLastSection && "mb-1")}>
      {section.groups.map((group, index) => (
        <SidebarGroup key={index} group={group} searchQuery={searchQuery} />
      ))}
      {!isLastSection && (
        <div className="mx-3 my-1.5 h-px bg-white/[0.04]" />
      )}
    </div>
  );
}
