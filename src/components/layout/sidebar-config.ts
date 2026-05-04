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
  Sparkles,
  MessageSquare,
  Presentation,
  FileDown,
  Library,
  AlertCircle,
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
              { title: "Users Activity", href: "/admin/activities", icon: Zap },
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
        title: "Questions by Topic",
        items: [
          {
            title: "Topics",
            href: "/admin/topics",
            icon: Library,
            children: [], // This will be populated dynamically if possible, or we just link to a list
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Academic Management",
        items: [
          {
            title: "Academic Structure",
            href: "/admin/academic",
            icon: GraduationCap,
            children: [
              { title: "Colleges", href: "/admin/colleges", icon: List },
              { title: "Departments", href: "/admin/departments", icon: List },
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
        title: "Study Management",
        items: [
          {
            title: "Study Material",
            href: "/admin/study-materials",
            icon: Library,
            children: [
              { title: "Browse Materials", href: "/admin/study-materials", icon: List },
              { title: "Upload Material", href: "/admin/study-materials/upload", icon: PlusCircle },
              { title: "Exam Blueprints", href: "/admin/study-materials?type=blueprint", icon: FileText },
              { title: "Short Notes", href: "/admin/study-materials?type=short_note", icon: Bookmark },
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
              { title: "Manage Categories", href: "/admin/blog/categories", icon: List },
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
          { title: "Testimony", href: "/admin/feedback", icon: MessageSquare },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Template Management",
        items: [
          {
            title: "PPT Templates",
            href: "/admin/templates",
            icon: Presentation,
            children: [
              { title: "Browse Templates", href: "/admin/templates", icon: List },
              { title: "Upload Template", href: "/admin/templates/upload", icon: PlusCircle },
              { title: "Categories", href: "/admin/templates/categories", icon: List },
              { title: "Download Stats", href: "/admin/templates/stats", icon: BarChart },
            ],
          },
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
          { title: "Global Instructions", href: "/admin/settings/instructions", icon: AlertCircle },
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
        title: "Questions by Topic",
        items: [
          {
            title: "Topics",
            href: "/encoder/topics",
            icon: Library,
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
  {
    groups: [
      {
        title: "Template Management",
        items: [
          {
            title: "PPT Templates",
            href: "/encoder/templates",
            icon: Presentation,
            children: [
              { title: "Browse Templates", href: "/encoder/templates", icon: List },
              { title: "Upload Template", href: "/encoder/templates/upload", icon: PlusCircle },
              { title: "Categories", href: "/encoder/templates/categories", icon: List },
            ],
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Study Management",
        items: [
          {
            title: "Study Material",
            href: "/encoder/study-materials",
            icon: Library,
            children: [
              { title: "Browse Materials", href: "/encoder/study-materials", icon: List },
              { title: "Upload Material", href: "/encoder/study-materials/upload", icon: PlusCircle },
            ],
          },
        ],
      },
    ],
  },
];

// Teacher Sidebar Configuration - With nested sub-menus
export const teacherSidebarConfig: SidebarConfig = [
  {
    groups: [
      {
        title: "Overview",
        items: [
          { title: "Dashboard", href: "/teacher/dashboard", icon: LayoutDashboard },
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
            href: "/teacher/exams",
            icon: FileText,
            children: [
              { title: "Browse Exams", href: "/teacher/exams", icon: List },
              { title: "Create Exam", href: "/teacher/exams/create", icon: PlusCircle },
              { title: "Questions", href: "/teacher/questions", icon: FileQuestion },
            ],
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Questions by Topic",
        items: [
          {
            title: "Topics",
            href: "/teacher/topics",
            icon: Library,
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Study Management",
        items: [
          {
            title: "Study Material",
            href: "/teacher/study-materials",
            icon: Library,
            children: [
              { title: "Browse Materials", href: "/teacher/study-materials", icon: List },
              { title: "Upload Material", href: "/teacher/study-materials/upload", icon: PlusCircle },
            ],
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Student Management",
        items: [
          {
            title: "Students",
            href: "/teacher/students",
            icon: Users,
            children: [
              { title: "Browse Students", href: "/teacher/students", icon: List },
              { title: "Import Students", href: "/teacher/students/import", icon: PlusCircle },
            ],
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Analytics",
        items: [
          { title: "Student Results", href: "/teacher/results", icon: BarChart },
          { title: "Question Stats", href: "/teacher/question-stats", icon: FileQuestion },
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
