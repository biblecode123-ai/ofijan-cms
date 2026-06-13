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
  Eye,
} from "lucide-react";
import { SidebarConfig } from "./sidebar-types";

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
              { title: "Activity", href: "/admin/activities", icon: Zap },
              { title: "Milestones", href: "/admin/milestones", icon: Target },
            ],
          },
        ],
      },
      {
        title: "Content",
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
      {
        title: "Topics",
        href: "/admin/topics",
        icon: Library,
      },
    ],
  },
    ],
  },
  {
    groups: [
      {
        title: "Academic",
        items: [
          {
            title: "Colleges",
            href: "/admin/colleges",
            icon: GraduationCap,
          },
          {
            title: "Departments",
            href: "/admin/departments",
            icon: GraduationCap,
          },
      {
        title: "Blueprint Management",
        href: "/admin/blueprints",
        icon: BrainCircuit,
        children: [
          { title: "All Blueprints", href: "/admin/blueprints", icon: List },
          { title: "Blueprint Explorer", href: "/admin/blueprints/explorer", icon: Eye },
          { title: "Create Blueprint", href: "/admin/blueprints/create", icon: PlusCircle },
        ],
      },
      {
        title: "Curricula",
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
        title: "Study Materials",
        items: [
          {
            title: "Short Notes",
            href: "/admin/short-notes",
            icon: Bookmark,
            children: [
              { title: "Browse Short Notes", href: "/admin/short-notes", icon: List },
              { title: "Create Short Note", href: "/admin/short-notes/create", icon: PlusCircle },
            ],
          },
        ],
      },
      {
        title: "Study Companion",
        items: [
          {
            title: "Plans",
            href: "/admin/study-plans",
            icon: BookOpen,
            children: [
              { title: "All Study Plans", href: "/admin/study-plans", icon: List },
            ],
          },
          { title: "Tasks", href: "/admin/study-tasks", icon: CheckSquare },
          { title: "Sessions", href: "/admin/study-sessions", icon: Clock },
          {
            title: "Quizzes",
            href: "/admin/study-quizzes",
            icon: BrainCircuit,
            children: [
              { title: "All Quizzes", href: "/admin/study-quizzes", icon: List },
            ],
          },
          { title: "Analytics", href: "/admin/study-analytics", icon: BarChart3 },
          { title: "Notifications", href: "/admin/study-notifications", icon: Bell },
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

export const encoderSidebarConfig: SidebarConfig = [
  {
    groups: [
      {
        title: "Overview",
        items: [
          { title: "Dashboard", href: "/encoder/dashboard", icon: LayoutDashboard },
        ],
      },
      {
        title: "Content",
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
          { title: "Topics", href: "/encoder/topics", icon: Library },
        ],
      },
      {
        title: "Study Materials",
        items: [
          {
            title: "Materials",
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

export const teacherSidebarConfig: SidebarConfig = [
  {
    groups: [
      {
        title: "Overview",
        items: [
          { title: "Dashboard", href: "/teacher/dashboard", icon: LayoutDashboard },
        ],
      },
      {
        title: "Content",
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
          { title: "Topics", href: "/teacher/topics", icon: Library },
        ],
      },
      {
        title: "Study Materials",
        items: [
          {
            title: "Materials",
            href: "/teacher/study-materials",
            icon: Library,
            children: [
              { title: "Browse Materials", href: "/teacher/study-materials", icon: List },
              { title: "Upload Material", href: "/teacher/study-materials/upload", icon: PlusCircle },
            ],
          },
        ],
      },
      {
        title: "Students",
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
      {
        title: "Curriculum",
        items: [
          { title: "Curricula", href: "/teacher/curriculum", icon: BookOpen },
          { title: "Blueprints", href: "/teacher/blueprints", icon: BrainCircuit },
        ],
      },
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

export function getFlatMenuItems(config: SidebarConfig) {
  return config.flatMap((section) =>
    section.groups.flatMap((group) => group.items)
  );
}
