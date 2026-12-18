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
  BarChart,
  PlusCircle,
  List,
  Target,
  MessageSquare,
  Building2,
  Layers,
  Calendar,
  BookMarked,
  Brain,
  Upload,
  History,
  ScrollText,
  Terminal,
  CreditCard,
  Send,
  Sparkles,
  Globe,
  Bot,
  Radio,
  AlertCircle,
  Gift,
  Wallet,
  DollarSign,
  Clock,
  Activity,
  AlertTriangle,
  HelpCircle,
  ClipboardCheck,
  Crown,
  Flame,
  Swords,
  Copy,
  Quote,
  ShieldAlert,
  FileJson,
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
        title: "Student Intelligence",
        items: [
          {
            title: "Student Insights",
            href: "/admin/student-insights",
            icon: Activity,
            children: [
              { title: "Learning Outcomes", href: "/admin/student-insights", icon: Activity },
              { title: "Study Analytics", href: "/admin/study-analytics", icon: BookMarked },
              { title: "Question Analytics", href: "/admin/questions/analytics", icon: FileQuestion },
            ],
          },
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
              { title: "Tutorial Students", href: "/admin/tutorial-students", icon: GraduationCap },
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
              { title: "Duplicate Cleanup", href: "/admin/exams/duplicates", icon: Copy },
              { title: "AI Processing Batches", href: "/admin/question-review", icon: Bot },
              { title: "Question Quality", href: "/admin/question-quality", icon: Activity },
              { title: "Categories", href: "/admin/categories", icon: List },
            ],
          },
        ],
      },
    ],
  },
  {\n    groups: [\n      {
    groups: [
      {
        title: "Standalone Quiz",
        items: [
          { title: "Quiz Studio", href: "/admin/standalone-quizzes", icon: ClipboardCheck },
        ],
      },
    ],
  },

