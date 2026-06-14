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
  FileUp,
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
  Gauge,
  Sliders,
  FolderTree,
  Search,
  Link,
  Layers,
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
        title: "Academic Structure",
        items: [
          {
            title: "Colleges",
            href: "/admin/colleges",
            icon: GraduationCap,
            children: [
              { title: "Browse Colleges", href: "/admin/colleges", icon: List },
              { title: "Create College", href: "/admin/colleges/create", icon: PlusCircle },
            ],
          },
          {
            title: "Departments",
            href: "/admin/departments",
            icon: GraduationCap,
            children: [
              { title: "Browse Departments", href: "/admin/departments", icon: List },
              { title: "Create Department", href: "/admin/departments/create", icon: PlusCircle },
            ],
          },
          {
            title: "Courses",
            href: "/admin/courses",
            icon: BookOpen,
            children: [
              { title: "Browse Courses", href: "/admin/courses", icon: List },
              { title: "Create Course", href: "/admin/courses/create", icon: PlusCircle },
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
          {
            title: "Blueprints",
            href: "/admin/blueprints",
            icon: BrainCircuit,
            children: [
              { title: "Browse Blueprints", href: "/admin/blueprints", icon: List },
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
        title: "Curriculum Intelligence",
        items: [
          {
            title: "Curriculum Dashboard",
            href: "/admin/curriculum/dashboard",
            icon: BarChart3,
          },
          {
            title: "Blueprint Dashboard",
            href: "/admin/blueprints/dashboard",
            icon: BrainCircuit,
          },
          {
            title: "Curriculum Explorer",
            href: "/admin/curriculum/explorer",
            icon: FolderTree,
          },
          {
            title: "Blueprint Explorer",
            href: "/admin/blueprints/explorer",
            icon: Eye,
          },
          {
            title: "Blueprint Analytics",
            href: "/admin/blueprints/analytics",
            icon: BarChart3,
          },
          {
            title: "Import / Export",
            href: "/admin/curriculum/import",
            icon: FileUp,
            children: [
              { title: "Import", href: "/admin/curriculum/import", icon: FileUp },
              { title: "Export", href: "/admin/curriculum/export", icon: FileDown },
            ],
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Content Library",
        items: [
          {
            title: "Exams",
            href: "/admin/exams",
            icon: FileText,
            children: [
              { title: "Browse Exams", href: "/admin/exams", icon: List },
              { title: "Create Exam", href: "/admin/exams/create", icon: PlusCircle },
            ],
          },
          {
            title: "Topics",
            href: "/admin/topics",
            icon: Library,
            children: [
              { title: "Browse Topics", href: "/admin/topics", icon: List },
              { title: "Create Topic", href: "/admin/topics/create", icon: PlusCircle },
            ],
          },
          {
            title: "Short Notes",
            href: "/admin/short-notes",
            icon: Bookmark,
            children: [
              { title: "Browse Short Notes", href: "/admin/short-notes", icon: List },
              { title: "Create Short Note", href: "/admin/short-notes/create", icon: PlusCircle },
            ],
          },
          {
            title: "Categories",
            href: "/admin/categories",
            icon: Layers,
            children: [
              { title: "Browse Categories", href: "/admin/categories", icon: List },
              { title: "Create Category", href: "/admin/categories/create", icon: PlusCircle },
            ],
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Exam Companion",
        items: [
          {
            title: "Study Plans",
            href: "/admin/study-plans",
            icon: BookOpen,
            children: [
              { title: "Browse Study Plans", href: "/admin/study-plans", icon: List },
              { title: "Create Study Plan", href: "/admin/study-plans/create", icon: PlusCircle },
              { title: "Study Tasks", href: "/admin/study-tasks", icon: CheckSquare },
              { title: "Study Sessions", href: "/admin/study-sessions", icon: Clock },
              { title: "Study Progress", href: "/admin/study-progress", icon: BarChart3 },
            ],
          },
          {
            title: "Study Quizzes",
            href: "/admin/study-quizzes",
            icon: Target,
          },
          {
            title: "Blueprint Readiness",
            href: "/admin/blueprint-readiness",
            icon: Gauge,
          },
          {
            title: "At-Risk Students",
            href: "/admin/study-at-risk",
            icon: AlertCircle,
          },
          {
            title: "Notifications",
            href: "/admin/study-notifications",
            icon: Bell,
          },
          {
            title: "Study Analytics",
            href: "/admin/study-analytics",
            icon: BarChart3,
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Student Analytics",
        items: [
          {
            title: "Users",
            href: "/admin/users",
            icon: Users,
            children: [
              { title: "Browse Users", href: "/admin/users", icon: List },
              { title: "Create User", href: "/admin/users/create", icon: PlusCircle },
            ],
          },
          {
            title: "Leaderboard",
            href: "/admin/leaderboard",
            icon: Trophy,
          },
          {
            title: "Activities",
            href: "/admin/activities",
            icon: Zap,
          },
          {
            title: "Milestones",
            href: "/admin/milestones",
            icon: Target,
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Growth & Marketing",
        items: [
          {
            title: "Ads",
            href: "/admin/ads",
            icon: Megaphone,
            children: [
              { title: "Browse Ads", href: "/admin/ads", icon: List },
              { title: "Create Ad", href: "/admin/ads/create", icon: PlusCircle },
            ],
          },
          {
            title: "Testimonials",
            href: "/admin/feedback",
            icon: MessageSquare,
            children: [
              { title: "Browse Testimonials", href: "/admin/feedback", icon: List },
              { title: "Create Testimonial", href: "/admin/feedback/create", icon: PlusCircle },
            ],
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "System",
        items: [
          {
            title: "Settings",
            href: "/admin/settings",
            icon: Settings,
            children: [
              { title: "System Settings", href: "/admin/settings", icon: Settings },
              { title: "Payment Settings", href: "/admin/settings/payments", icon: CreditCard },
            ],
          },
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
          {
            title: "Topics",
            href: "/encoder/topics",
            icon: Library,
            children: [
              { title: "Browse Topics", href: "/encoder/topics", icon: List },
              { title: "Create Topic", href: "/encoder/topics/create", icon: PlusCircle },
            ],
          },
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
          {
            title: "Topics",
            href: "/teacher/topics",
            icon: Library,
            children: [
              { title: "Browse Topics", href: "/teacher/topics", icon: List },
              { title: "Create Topic", href: "/teacher/topics/create", icon: PlusCircle },
            ],
          },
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
          {
            title: "Curricula",
            href: "/teacher/curriculum",
            icon: BookOpen,
            children: [
              { title: "Browse Curricula", href: "/teacher/curriculum", icon: List },
            ],
          },
          {
            title: "Blueprints",
            href: "/teacher/blueprints",
            icon: BrainCircuit,
            children: [
              { title: "Browse Blueprints", href: "/teacher/blueprints", icon: List },
            ],
          },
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
