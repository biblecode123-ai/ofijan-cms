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
  BrainCircuit,
  Stethoscope,
  ClipboardList,
  Bell,
  Clock,
  CheckSquare,
  BarChart3,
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
        title: "Curriculum",
        items: [
          {
            title: "Curriculum",
            href: "/admin/curriculum",
            icon: BookOpen,
            children: [
              { title: "Browse Curricula", href: "/admin/curriculum", icon: List },
              { title: "Create Curriculum", href: "/admin/curriculum/create", icon: PlusCircle },
            ],
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Blueprint",
        items: [
          {
            title: "Blueprints",
            href: "/admin/blueprints",
            icon: BrainCircuit,
            children: [
              { title: "All Blueprints", href: "/admin/blueprints", icon: List },
              { title: "Create Blueprint", href: "/admin/blueprints/create", icon: PlusCircle },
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
      {
        title: "Study Companion",
        items: [
          {
            title: "Study Plans",
            href: "/admin/study-plans",
            icon: BookOpen,
            children: [
              { title: "All Study Plans", href: "/admin/study-plans", icon: List },
            ],
          },
          { title: "Study Tasks", href: "/admin/study-tasks", icon: CheckSquare },
          { title: "Study Sessions", href: "/admin/study-sessions", icon: Clock },
          { title: "Study Quizzes", href: "/admin/study-quizzes", icon: BrainCircuit },
          { title: "Performance Analytics", href: "/admin/study-analytics", icon: BarChart3 },
          { title: "Notifications", href: "/admin/study-notifications", icon: Bell },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Notifications",
        items: [
          { title: "Notifications", href: "/admin/notifications", icon: Bell },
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
        title: "Curriculum",
        items: [
          { title: "Curriculum", href: "/teacher/curriculum", icon: BookOpen },
          { title: "Blueprints", href: "/teacher/blueprints", icon: BrainCircuit },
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
          { title: "Weakness Analysis", href: "/teacher/weaknesses", icon: Stethoscope },
          { title: "Prescriptions", href: "/teacher/prescriptions", icon: ClipboardList },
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
