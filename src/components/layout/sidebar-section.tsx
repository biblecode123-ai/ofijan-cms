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
    <div className={cn(!isLastSection && "mb-2")}>
      {section.groups.map((group, index) => (
        <SidebarGroup key={index} group={group} searchQuery={searchQuery} />
      ))}
      {!isLastSection && (
        <div className="mx-2.5 my-2 h-px bg-white/[0.07]" />
      )}
    </div>
  );
}
