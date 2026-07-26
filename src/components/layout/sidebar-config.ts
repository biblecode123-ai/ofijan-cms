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
        title: "Study Management",
        items: [
          {
            title: "Study Plans",
            href: "/admin/study-plans",
            icon: Calendar,
            children: [
              { title: "Browse Plans", href: "/admin/study-plans", icon: List },
              { title: "Analytics", href: "/admin/study-plans/analytics", icon: BarChart },
            ],
          },
          {
            title: "Study Materials",
            href: "/admin/study-materials",
            icon: BookMarked,
            children: [
              { title: "Browse Materials", href: "/admin/study-materials", icon: List },
              { title: "Upload Material", href: "/admin/study-materials/upload", icon: PlusCircle },
            ],
          },
          {
            title: "Study Sessions",
            href: "/admin/study-sessions",
            icon: Clock,
          },
          {
            title: "Study Tasks",
            href: "/admin/study-tasks",
            icon: ClipboardCheck,
          },
          {
            title: "Study Quizzes",
            href: "/admin/study-quizzes",
            icon: HelpCircle,
          },
          {
            title: "Student Progress",
            href: "/admin/study-progress",
            icon: Activity,
          },
          {
            title: "At-Risk Students",
            href: "/admin/study-at-risk",
            icon: AlertTriangle,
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
        title: "Blueprint Management",
        items: [
          {
            title: "Blueprints",
            href: "/admin/blueprints",
            icon: Layers,
            children: [
              { title: "Browse Blueprints", href: "/admin/blueprints", icon: List },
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
        title: "Marketing & Referrals",
        items: [
          {
            title: "Marketing & Referrals",
            href: "/admin/promoters",
            icon: Gift,
            children: [
              { title: "Promoters", href: "/admin/promoters", icon: List },
              { title: "Pending Approvals", href: "/admin/promoters?tab=pending", icon: AlertCircle },
              { title: "Commissions", href: "/admin/promoters?tab=commissions", icon: Trophy },
              { title: "Withdrawals", href: "/admin/promoters?tab=withdrawals", icon: Send },
              { title: "Referral Overview", href: "/admin/referrals", icon: Users },
              { title: "Settings", href: "/admin/promoters/settings", icon: Settings },
            ],
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Business Intelligence",
        items: [
          { title: "Business Intelligence", href: "/admin/business-intelligence", icon: BarChart },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Tutor Marketplace",
        items: [
          {
            title: "Tutor Marketplace",
            href: "/admin/tutor-marketplace",
            icon: GraduationCap,
            children: [
              { title: "Dashboard", href: "/admin/tutor-marketplace", icon: LayoutDashboard },
              { title: "Applications", href: "/admin/tutor-marketplace/applications", icon: FileText },
              { title: "Approved Tutors", href: "/admin/tutor-marketplace/tutors", icon: Users },
              { title: "Requests", href: "/admin/tutor-marketplace/requests", icon: Send },
              { title: "Smart Matching", href: "/admin/tutor-marketplace/matching", icon: Bot },
              { title: "Assignments", href: "/admin/tutor-marketplace/assignments", icon: Target },
              { title: "Active Sessions", href: "/admin/tutor-marketplace/sessions", icon: Radio },
              { title: "Payments", href: "/admin/tutor-marketplace/payments", icon: DollarSign },
              { title: "Reviews", href: "/admin/tutor-marketplace/reviews", icon: MessageSquare },
              { title: "Reports", href: "/admin/tutor-marketplace/reports", icon: BarChart },
            ],
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "AI Tools",
        items: [
          {
            title: "AI Question Import",
            href: "/admin/ai-import",
            icon: Brain,
            children: [
              { title: "Import Dashboard", href: "/admin/ai-import", icon: Upload },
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
          },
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
        title: "Study Plans",
        items: [
          {
            title: "Study Plans",
            href: "/encoder/study-plans",
            icon: Calendar,
            children: [
              { title: "Browse Plans", href: "/encoder/study-plans", icon: List },
            ],
          },
          {
            title: "Study Materials",
            href: "/encoder/study-materials",
            icon: BookMarked,
            children: [
              { title: "Browse Materials", href: "/encoder/study-materials", icon: List },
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
  {
    groups: [
      {
        title: "Study Plans",
        items: [
          {
            title: "Study Plans",
            href: "/teacher/study-plans",
            icon: Calendar,
            children: [
              { title: "Browse Plans", href: "/teacher/study-plans", icon: List },
              { title: "Analytics", href: "/teacher/study-plans/analytics", icon: BarChart },
            ],
          },
          {
            title: "Study Materials",
            href: "/teacher/study-materials",
            icon: BookMarked,
            children: [
              { title: "Browse Materials", href: "/teacher/study-materials", icon: List },
            ],
          },
        ],
      },
    ],
  },
];

// ─── PROMOTER SIDEBAR CONFIG ────────────────────────────

export const promoterSidebarConfig: SidebarConfig = [
  {
    groups: [
      {
        title: "Overview",
        items: [
          { title: "Dashboard", href: "/promoter/dashboard", icon: LayoutDashboard },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Referral Management",
        items: [
          {
            title: "My Referral Links",
            href: "/promoter/links",
            icon: Send,
          },
          {
            title: "My Users",
            href: "/promoter/users",
            icon: Users,
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Earnings",
        items: [
          { title: "Revenue Dashboard", href: "/promoter/revenue", icon: BarChart },
          { title: "Commission History", href: "/promoter/commissions", icon: Trophy },
          { title: "My Wallet", href: "/promoter/wallet", icon: Wallet },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Marketing",
        items: [
          { title: "Marketing Tools", href: "/promoter/performance", icon: Megaphone },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Account",
        items: [
          { title: "Settings", href: "/promoter/settings", icon: Settings },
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
