"use client";

import { UserRole } from "@/store/auth-store";
import { LucideIcon } from "lucide-react";

export interface SidebarItem {
  title: string;
  href: string;
  icon: LucideIcon;
  roles?: UserRole[];
  badge?: string | number;
  children?: SidebarItem[];
}

export interface SidebarGroup {
  title: string;
  items: SidebarItem[];
}

export interface SidebarSection {
  title?: string;
  groups: SidebarGroup[];
}

export type SidebarConfig = SidebarSection[];
