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
  Globe,
  Bot,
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
  Award,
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
              { title: "Image Past Papers", href: "/admin/past-papers", icon: Upload },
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
  {
    groups: [
      {
        title: "Quizzes",
        items: [
          { title: "Quizzes", href: "/admin/quizzes", icon: ClipboardCheck },
          { title: "Leagues", href: "/admin/leagues", icon: Crown },
          { title: "Streak Milestones", href: "/admin/streak-milestones", icon: Flame },
          { title: "Quiz Rules (XP)", href: "/admin/quiz-rules", icon: Zap },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Study Management",
        items: [
          { title: "Study Management", href: "/admin/study-plans", icon: Calendar },
          { title: "Short Notes", href: "/admin/short-notes", icon: BookMarked },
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
          {
            title: "Ads",
            href: "/admin/ads",
            icon: Megaphone,
            children: [
              { title: "Dashboard", href: "/admin/ads", icon: LayoutDashboard },
              { title: "Campaigns", href: "/admin/ads/campaigns", icon: Target },
              { title: "Advertisers", href: "/admin/ads/advertisers", icon: Building2 },
              { title: "Agreements", href: "/admin/ads/agreements", icon: FileText },
              { title: "Creative review", href: "/admin/ads/creatives", icon: ClipboardCheck },
              { title: "Placements", href: "/admin/ads/placements", icon: Layers },
              { title: "Title sponsor", href: "/admin/ads/title-sponsor", icon: Award },
              { title: "Legacy ads", href: "/admin/ads/legacy", icon: History },
            ],
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Feedback",
        items: [
          { title: "Student Testimonials", href: "/admin/student-testimonials", icon: Quote },
          { title: "Exam feedback", href: "/admin/feedback", icon: MessageSquare },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Marketing & Referrals",
        items: [
          { title: "Marketing & Referrals", href: "/admin/promoters", icon: Gift },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Payments & Revenue",
        items: [
          {
            title: "Payments",
            href: "/admin/payments",
            icon: Wallet,
            badge: "pending",
            children: [
              { title: "All Requests", href: "/admin/payments", icon: List },
              { title: "Revenue Overview", href: "/admin/revenue", icon: BarChart },
              { title: "Premium Access Audit", href: "/admin/premium-audit", icon: ShieldAlert },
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
        title: "Subscription",
        items: [
          { title: "Plans & Payment", href: "/student/subscription", icon: Crown },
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

// Student Sidebar Configuration
export const studentSidebarConfig: SidebarConfig = [
  {
    groups: [
      {
        title: "Overview",
        items: [
          { title: "Dashboard", href: "/student/dashboard", icon: LayoutDashboard },
          { title: "My Performance", href: "/student/performance", icon: BarChart },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Subscription",
        items: [
          { title: "Plans & Payment", href: "/student/subscription", icon: Crown },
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
