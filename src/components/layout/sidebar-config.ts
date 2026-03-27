"use client";

import {
  LayoutDashboard,
  Users,
  FileQuestion,
  FileText,
  GraduationCap,
  BookOpen,
  Trophy,
  Zap,
  Megaphone,
  Settings,
  CreditCard,
  BarChart,
  Bookmark,
  PlusCircle,
  List,
  Target,
} from "lucide-react";
import { SidebarConfig } from "./sidebar-types";

// Admin Sidebar Configuration - With nested sub-menus
export const adminSidebarConfig: SidebarConfig = [
  {
    groups: [
      {
        title: "Overview",
        items: [
          { title: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "User Management",
        items: [
          {
            title: "Users",
            href: "/admin/users",
            icon: Users,
            children: [
              { title: "Browse Users", href: "/admin/users", icon: List },
              { title: "Create User", href: "/admin/users/create", icon: PlusCircle },
              { title: "Leaderboard", href: "/admin/leaderboard", icon: Trophy },
              { title: "Student Activity", href: "/admin/activities", icon: Zap },
              { title: "Milestones", href: "/admin/milestones", icon: Target },
            ],
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Content Management",
        items: [
          { title: "Topics", href: "/admin/topics", icon: Bookmark },
          {
            title: "Questions",
            href: "/admin/questions",
            icon: FileQuestion,
            children: [
              { title: "Browse Questions", href: "/admin/questions", icon: List },
              { title: "Create Question", href: "/admin/questions/create", icon: PlusCircle },
              { title: "Question Analytics", href: "/admin/questions/analytics", icon: BarChart },
            ],
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Exam Management",
        items: [
          {
            title: "Exams",
            href: "/admin/exams",
            icon: FileText,
            children: [
              { title: "Browse Exams", href: "/admin/exams", icon: List },
              { title: "Create Exam", href: "/admin/exams/create", icon: PlusCircle },
              { title: "Categories", href: "/admin/categories", icon: List },
            ],
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Scholarship Management",
        items: [
          {
            title: "Scholarships",
            href: "/admin/scholarships",
            icon: GraduationCap,
            children: [
              { title: "Browse Scholarships", href: "/admin/scholarships", icon: List },
              { title: "Create Scholarship", href: "/admin/scholarships/create", icon: PlusCircle },
              { title: "Scholarship Preference", href: "/admin/scholarships/preferences", icon: Settings },
            ],
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Blog Management",
        items: [
          {
            title: "Blog",
            href: "/admin/blog",
            icon: BookOpen,
            children: [
              { title: "Browse Posts", href: "/admin/blog", icon: List },
              { title: "Create Post", href: "/admin/blog/create", icon: PlusCircle },
            ],
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Marketing",
        items: [
          { title: "Ads", href: "/admin/ads", icon: Megaphone },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Analytics",
        items: [
          { title: "Analytics", href: "/admin/analytics", icon: BarChart },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Settings",
        items: [
          { title: "System Settings", href: "/admin/settings", icon: Settings },
          { title: "Feature Settings", href: "/admin/settings/features", icon: Settings },
          { title: "Payment Settings", href: "/admin/settings/payments", icon: CreditCard },
        ],
      },
    ],
  },
];

// Encoder Sidebar Configuration - With nested sub-menus
export const encoderSidebarConfig: SidebarConfig = [
  {
    groups: [
      {
        title: "Overview",
        items: [
          { title: "Dashboard", href: "/encoder/dashboard", icon: LayoutDashboard },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Exam Management",
        items: [
          {
            title: "Exams",
            href: "/encoder/exams",
            icon: FileText,
            children: [
              { title: "Browse Exams", href: "/encoder/exams", icon: List },
              { title: "Create Exam", href: "/encoder/exams/create", icon: PlusCircle },
            ],
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Scholarship Management",
        items: [
          {
            title: "Scholarships",
            href: "/encoder/scholarships",
            icon: GraduationCap,
            children: [
              { title: "Browse Scholarships", href: "/encoder/scholarships", icon: List },
              { title: "Create Scholarship", href: "/encoder/scholarships/create", icon: PlusCircle },
            ],
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Blog Management",
        items: [
          {
            title: "Blog",
            href: "/encoder/blog",
            icon: BookOpen,
            children: [
              { title: "Browse Posts", href: "/encoder/blog", icon: List },
              { title: "Create Post", href: "/encoder/blog/create", icon: PlusCircle },
            ],
          },
        ],
      },
    ],
  },
];

// Flatten config to get all items for backwards compatibility
export function getFlatMenuItems(config: SidebarConfig) {
  return config.flatMap((section) =>
    section.groups.flatMap((group) => group.items)
  );
}
