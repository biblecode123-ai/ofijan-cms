"use client";

import {
  LayoutDashboard,
  Users,
  FileQuestion,
  FileText,
  GraduationCap,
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
  FileDown,
  Library,
  AlertCircle,
  BookOpen,
  ClipboardList,
  Building2,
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
        title: "Academic Management",
        items: [
          {
            title: "Academic Structure",
            href: "/admin/academic",
            icon: GraduationCap,
            children: [
              { title: "Colleges", href: "/admin/colleges", icon: List },
              { title: "Departments", href: "/admin/departments", icon: List },
              { title: "Curriculum", href: "/admin/curriculum", icon: GraduationCap },
            ],
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Universities",
        items: [
          {
            title: "Universities",
            href: "/admin/universities",
            icon: Building2,
            children: [
              { title: "Browse Universities", href: "/admin/universities", icon: List },
              { title: "Add University", href: "/admin/universities/create", icon: PlusCircle },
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
          {
            title: "Study Plans",
            href: "/admin/study-plans",
            icon: ClipboardList,
            children: [
              { title: "Browse Plans", href: "/admin/study-plans", icon: List },
              { title: "Analytics", href: "/admin/study-plans/analytics", icon: BarChart },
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
        title: "Feedback",
        items: [
          { title: "Testimony", href: "/admin/feedback", icon: MessageSquare },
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
          {
            title: "Study Plans",
            href: "/encoder/study-plans",
            icon: ClipboardList,
            children: [
              { title: "Browse Plans", href: "/encoder/study-plans", icon: List },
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
          {
            title: "Study Plans",
            href: "/teacher/study-plans",
            icon: ClipboardList,
            children: [
              { title: "Browse Plans", href: "/teacher/study-plans", icon: List },
              { title: "Analytics", href: "/teacher/study-plans/analytics", icon: BarChart },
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
