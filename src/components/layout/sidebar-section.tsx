"use client";

import { SidebarGroup } from "./sidebar-group";
import { SidebarSection as SidebarSectionType } from "./sidebar-types";

interface SidebarSectionProps {
  section: SidebarSectionType;
  collapsed: boolean;
}

export function SidebarSection({ section, collapsed }: SidebarSectionProps) {
  return (
    <>
      {section.groups.map((group, index) => (
        <SidebarGroup key={index} group={group} collapsed={collapsed} />
      ))}
    </>
  );
}
