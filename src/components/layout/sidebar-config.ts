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
        title: "Academic Management",
        items: [
          { 
            title: "Curriculum Dashboard", 
            href: "/admin/curriculum/dashboard", 
            icon: BarChart3,
          },
          { 
            title: "Courses", 
            href: "/admin/courses", 
            icon: BookOpen,
          },
          { 
            title: "Curriculum Explorer", 
            href: "/admin/curriculum/explorer", 
            icon: FolderTree,
          },
          { 
            title: "Curriculum Import", 
            href: "/admin/curriculum/import", 
            icon: FileUp,
          },
          { 
            title: "Curriculum Export", 
            href: "/admin/curriculum/export", 
            icon: FileDown,
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Student Success",
        items: [
          { 
            title: "Study Plans", 
            href: "/admin/study-plans", 
            icon: BookOpen,
            children: [
              { title: "All Study Plans", href: "/admin/study-plans", icon: List },
              { title: "Study Tasks", href: "/admin/study-tasks", icon: CheckSquare },
              { title: "Study Sessions", href: "/admin/study-sessions", icon: Clock },
              { title: "Study Progress", href: "/admin/study-progress", icon: BarChart3 },
            ]
          },
          { title: "Study Plan Settings", href: "/admin/study-plans/settings", icon: Sliders },
          { title: "Quiz Performance", href: "/admin/study-quizzes", icon: Target },
          { title: "Blueprint Readiness", href: "/admin/blueprint-readiness", icon: Gauge },
          { title: "At-Risk Students", href: "/admin/study-at-risk", icon: AlertCircle },
          { title: "Study Notifications", href: "/admin/study-notifications", icon: Bell },
          { title: "Study Analytics", href: "/admin/study-analytics", icon: BarChart3 },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Academic Blueprint",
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
            title: "Curricula",
            href: "/admin/curriculum",
            icon: BookOpen,
            children: [
              { title: "Browse Curricula", href: "/admin/curriculum", icon: List },
              { title: "Create Curriculum", href: "/admin/curriculum/create", icon: PlusCircle },
            ],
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
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Knowledge Base",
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
            title: "Topics (Bank)",
            href: "/admin/topics",
            icon: Library,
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
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Learning Engine",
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
          {
            title: "Study Quizzes",
            href: "/admin/study-quizzes",
            icon: BrainCircuit,
            children: [
              { title: "All Quizzes", href: "/admin/study-quizzes", icon: List },
            ],
          },
          { title: "Study Analytics", href: "/admin/study-analytics", icon: BarChart3 },
          { title: "Notifications", href: "/admin/study-notifications", icon: Bell },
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
    ],
  },
  {
    groups: [
      {
        title: "Growth",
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
