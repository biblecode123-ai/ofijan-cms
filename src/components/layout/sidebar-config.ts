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
  BarChart3,
  PlusCircle,
  List,
  Target,
  MessageSquare,
  MessagesSquare,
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
  Database,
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
        title: "Question Community",
        items: [
          { title: "Question Discussions", href: "/admin/question-discussions", icon: MessagesSquare },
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
          { title: "Study Plans", href: "/admin/study-plans", icon: Calendar },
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
          { title: "Ads", href: "/admin/ads", icon: Megaphone, children: [
            { title: "Dashboard", href: "/admin/ads", icon: LayoutDashboard },
             { title: "Campaigns", href: "/admin/ads/campaigns", icon: Target },
             { title: "Advertisers", href: "/admin/ads/advertisers", icon: Building2 },
            { title: "Agreements", href: "/admin/ads/agreements", icon: FileText },
            { title: "Creative review", href: "/admin/ads/creatives", icon: ClipboardCheck },
            { title: "Placements", href: "/admin/ads/placements", icon: Layers },
          ] },
          { title: "Newsletter", href: "/admin/newsletter", icon: Megaphone },
          {
            title: "Telegram",
            href: "/admin/telegram",
            icon: Bot,
            children: [
              { title: "Bot Settings", href: "/admin/telegram", icon: Settings },
              { title: "Telegram Challenges", href: "/admin/telegram/challenges", icon: Swords },
              { title: "Telegram Users", href: "/admin/telegram/users", icon: Users },
              { title: "Weekly Reports", href: "/admin/weekly-reports", icon: BarChart3 },
            ],
          },
          {
            title: "Notifications",
            href: "/admin/notifications",
            icon: Megaphone,
            children: [
              { title: "Send Notification", href: "/admin/notifications/send", icon: Send },
              { title: "Notification History", href: "/admin/notifications/history", icon: Clock },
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
          { title: "Blogs", href: "/admin/blogs", icon: ScrollText },
          {
            title: "Study Materials",
            href: "/admin/study-materials",
            icon: BookMarked,
            children: [
              { title: "Browse Materials", href: "/admin/study-materials", icon: List },
              { title: "Create Material", href: "/admin/study-materials/create", icon: PlusCircle },
            ],
          },
          {
            title: "Short Notes",
            href: "/admin/short-notes",
            icon: BookMarked,
            children: [
              { title: "Manage Notes", href: "/admin/short-notes", icon: List },
              { title: "Import/Export", href: "/admin/short-notes/import-export", icon: Upload },
              { title: "Protection", href: "/admin/short-notes/protection", icon: ShieldAlert },
            ],
          },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Finance",
        items: [
          { title: "Payments", href: "/admin/payments", icon: CreditCard },
          { title: "Plans", href: "/admin/plans", icon: FileText },
          { title: "Merchant Config", href: "/admin/merchant-config", icon: Settings },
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
              { title: "General", href: "/admin/settings", icon: Settings },
              { title: "Feature Switches", href: "/admin/insights/switches", icon: Terminal },
            ],
          },
          {
            title: "Data Quality",
            href: "/admin/data-quality",
            icon: Activity,
          },
          { title: "Database", href: "/admin/database", icon: Database },
          {
            title: "AI Import",
            href: "/admin/ai-import",
            icon: Bot,
          },
          { title: "Audit Log", href: "/admin/audit-log", icon: ScrollText },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Teacher",
        items: [
          {
            title: "Dashboard",
            href: "/teacher/dashboard",
            icon: LayoutDashboard,
            children: [
              { title: "Overview", href: "/teacher/dashboard", icon: LayoutDashboard },
              { title: "Teacher Insights", href: "/teacher/insights", icon: Activity },
              { title: "Question Analytics", href: "/teacher/question-analytics", icon: FileQuestion },
            ],
          },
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

// Encoder, student, teacher and promoter navigation was previously
// defined alongside the admin menu. Keep each role's menu independent.
export const encoderSidebarConfig: SidebarConfig = [
  { groups: [{ title: "Overview", items: [{ title: "Dashboard", href: "/encoder/dashboard", icon: LayoutDashboard }] }] },
  { groups: [{ title: "Subscription", items: [{ title: "Plans & Payment", href: "/student/subscription", icon: Crown }] }] },
  { groups: [{ title: "Exam Management", items: [{ title: "Exams", href: "/encoder/exams", icon: FileText, children: [{ title: "Browse Exams", href: "/encoder/exams", icon: List }, { title: "Create Exam", href: "/encoder/exams/create", icon: PlusCircle }] }] }] },
  { groups: [{ title: "Study Plans", items: [
    { title: "Study Plans", href: "/encoder/study-plans", icon: Calendar, children: [{ title: "Browse Plans", href: "/encoder/study-plans", icon: List }] },
    { title: "Study Materials", href: "/encoder/study-materials", icon: BookMarked, children: [{ title: "Browse Materials", href: "/encoder/study-materials", icon: List }] },
  ] }] },
];

export const studentSidebarConfig: SidebarConfig = [
  { groups: [{ title: "Overview", items: [{ title: "Dashboard", href: "/student/dashboard", icon: LayoutDashboard }, { title: "My Performance", href: "/student/performance", icon: BarChart }] }] },
  { groups: [{ title: "Subscription", items: [{ title: "Plans & Payment", href: "/student/subscription", icon: Crown }] }] },
];

export const teacherSidebarConfig: SidebarConfig = [
  { groups: [{ title: "Overview", items: [{ title: "Dashboard", href: "/teacher/dashboard", icon: LayoutDashboard }] }] },
  { groups: [{ title: "Exam Management", items: [{ title: "Exams", href: "/teacher/exams", icon: FileText, children: [{ title: "Browse Exams", href: "/teacher/exams", icon: List }, { title: "Create Exam", href: "/teacher/exams/create", icon: PlusCircle }, { title: "Questions", href: "/teacher/questions", icon: FileQuestion }] }] }] },
  { groups: [{ title: "Student Management", items: [{ title: "Students", href: "/teacher/students", icon: Users, children: [{ title: "Browse Students", href: "/teacher/students", icon: List }, { title: "Import Students", href: "/teacher/students/import", icon: PlusCircle }] }] }] },
  { groups: [{ title: "Analytics", items: [{ title: "Student Results", href: "/teacher/results", icon: BarChart }, { title: "Question Stats", href: "/teacher/question-stats", icon: FileQuestion }] }] },
  { groups: [{ title: "Study Plans", items: [
    { title: "Study Plans", href: "/teacher/study-plans", icon: Calendar, children: [{ title: "Browse Plans", href: "/teacher/study-plans", icon: List }, { title: "Analytics", href: "/teacher/study-plans/analytics", icon: BarChart }] },
    { title: "Study Materials", href: "/teacher/study-materials", icon: BookMarked, children: [{ title: "Browse Materials", href: "/teacher/study-materials", icon: List }] },
  ] }] },
];

export const promoterSidebarConfig: SidebarConfig = [
  { groups: [{ title: "Overview", items: [{ title: "Dashboard", href: "/promoter/dashboard", icon: LayoutDashboard }] }] },
  { groups: [{ title: "Referral Management", items: [{ title: "My Referral Links", href: "/promoter/links", icon: Send }, { title: "My Users", href: "/promoter/users", icon: Users }] }] },
  { groups: [{ title: "Earnings", items: [{ title: "Revenue Dashboard", href: "/promoter/revenue", icon: BarChart }, { title: "Commission History", href: "/promoter/commissions", icon: Trophy }, { title: "My Wallet", href: "/promoter/wallet", icon: Wallet }] }] },
  { groups: [{ title: "Marketing", items: [{ title: "Marketing Tools", href: "/promoter/performance", icon: Megaphone }] }] },
  { groups: [{ title: "Account", items: [{ title: "Settings", href: "/promoter/settings", icon: Settings }] }] },
];

/**
 * Returns leaf routes that appear more than once in a single sidebar.
 * Parent hrefs are intentionally excluded when the item has children because
 * expandable parents are buttons, not navigable links.
 */
export function findDuplicateSidebarRoutes(config: SidebarConfig): string[] {
  const counts = new Map<string, number>();

  for (const section of config) {
    for (const group of section.groups) {
      for (const item of group.items) {
        const routes = item.children?.length
          ? item.children.map((child) => child.href)
          : [item.href];

        for (const route of routes) {
          counts.set(route, (counts.get(route) ?? 0) + 1);
        }
      }
    }
  }

  return [...counts.entries()]
    .filter(([, count]) => count > 1)
    .map(([route]) => route)
    .sort();
}

// Flatten config to get all items for backwards compatibility
export function getFlatMenuItems(config: SidebarConfig) {
  return config.flatMap((section) =>
    section.groups.flatMap((group) => group.items)
  );
}
