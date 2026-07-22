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
  Target,
  MessageSquare,
  FileDown,
  FileUp,
  Library,
  AlertCircle,
  BookOpen,
  BrainCircuit,
  Bell,
  Eye,
  BarChart3,
  Gauge,
  FolderTree,
  Layers,
  Gift,
  Coins,
  UserCheck,
  ShieldAlert,
  Crown,
  Award,
  Share2,
  Building2,
  PieChart,
  TrendingUp,
  Crosshair,
  LineChart,
  DollarSign,
  Tags,
  Star,
  Newspaper,
  Radio,
  Telescope,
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
          { title: "Universities", href: "/admin/universities", icon: Building2 },
          { title: "Colleges", href: "/admin/colleges", icon: GraduationCap },
          { title: "Departments", href: "/admin/departments", icon: GraduationCap },
          { title: "Courses", href: "/admin/courses", icon: BookOpen },
          { title: "Curricula", href: "/admin/curriculum", icon: BookOpen },
          { title: "Blueprints", href: "/admin/blueprints", icon: BrainCircuit },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Curriculum Intelligence",
        items: [
          { title: "Blueprint Explorer", href: "/admin/blueprints/explorer", icon: Eye },
          { title: "Blueprint Analytics", href: "/admin/blueprints/analytics", icon: BarChart3 },
          {
            title: "Curriculum Import/Export",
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
          { title: "Exams", href: "/admin/exams", icon: FileText },
          { title: "Short Notes", href: "/admin/short-notes", icon: Bookmark },
          { title: "Categories", href: "/admin/categories", icon: Layers },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Exam Companion",
        items: [
          { title: "Study Plans", href: "/admin/study-plans", icon: BookOpen },
          { title: "Study Quizzes", href: "/admin/study-quizzes", icon: Target },
          { title: "Blueprint Readiness", href: "/admin/blueprint-readiness", icon: Gauge },
          { title: "At-Risk Students", href: "/admin/study-at-risk", icon: AlertCircle },
          { title: "Notifications", href: "/admin/study-notifications", icon: Bell },
          { title: "Study Analytics", href: "/admin/study-analytics", icon: BarChart3 },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Student Analytics",
        items: [
          { title: "Users", href: "/admin/users", icon: Users },
          { title: "Leaderboard", href: "/admin/leaderboard", icon: Trophy },
          { title: "Activities", href: "/admin/activities", icon: Zap },
          { title: "Milestones", href: "/admin/milestones", icon: Target },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Competitor Intelligence",
        items: [
          { title: "Dashboard", href: "/admin/competitors", icon: TrendingUp },
          { title: "Competitors", href: "/admin/competitors/list", icon: Crosshair },
          { title: "AI Insights", href: "/admin/competitors/insights", icon: BrainCircuit },
          { title: "Market Reports", href: "/admin/competitors/reports", icon: LineChart },
          { title: "Pricing Watch", href: "/admin/competitors/pricing", icon: DollarSign },
          { title: "Feature Tracker", href: "/admin/competitors/features", icon: Tags },
          { title: "Reviews", href: "/admin/competitors/reviews", icon: Star },
          { title: "Content Monitor", href: "/admin/competitors/content", icon: Newspaper },
          { title: "Social Monitor", href: "/admin/competitors/social", icon: Radio },
          { title: "Campaigns", href: "/admin/competitors/campaigns", icon: Telescope },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Business Intelligence",
        items: [
          { title: "Dashboard", href: "/admin/business-intelligence", icon: PieChart },
          { title: "Revenue Analytics", href: "/admin/business-intelligence/revenue", icon: DollarSign },
          { title: "User Analytics", href: "/admin/business-intelligence/users", icon: Users },
          { title: "Growth Metrics", href: "/admin/business-intelligence/growth", icon: TrendingUp },
          { title: "Performance Reports", href: "/admin/business-intelligence/reports", icon: LineChart },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "REFERRALS",
        items: [
          { title: "Overview", href: "/admin/referrals", icon: BarChart3 },
          { title: "Points Settings", href: "/admin/referrals/settings", icon: Coins },
          { title: "Referral Management", href: "/admin/referrals/management", icon: UserCheck },
          { title: "Points Ledger", href: "/admin/referrals/ledger", icon: FileText },
          { title: "Fraud Detection", href: "/admin/referrals/fraud", icon: ShieldAlert },
          { title: "Premium Control", href: "/admin/referrals/premium", icon: Crown },
          { title: "Leaderboard", href: "/admin/referrals/leaderboard", icon: Trophy },
          { title: "Rewards", href: "/admin/referrals/rewards", icon: Gift },
          { title: "Social Tracking", href: "/admin/referrals/social", icon: Share2 },
        ],
      },
    ],
  },
  {
    groups: [
      {
        title: "Growth & Marketing",
        items: [
          { title: "Ads", href: "/admin/ads", icon: Megaphone },
          { title: "Testimonials", href: "/admin/feedback", icon: MessageSquare },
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
            title: "System Settings",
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
          { title: "Exams", href: "/encoder/exams", icon: FileText },
          { title: "Topics", href: "/encoder/topics", icon: Library },
        ],
      },
      {
        title: "Study Materials",
        items: [
          { title: "Materials", href: "/encoder/study-materials", icon: Library },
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
          { title: "Exams", href: "/teacher/exams", icon: FileText },
          { title: "Questions", href: "/teacher/questions", icon: FileQuestion },
          { title: "Topics", href: "/teacher/topics", icon: Library },
        ],
      },
      {
        title: "Study Materials",
        items: [
          { title: "Materials", href: "/teacher/study-materials", icon: Library },
        ],
      },
      {
        title: "Students",
        items: [
          { title: "Students", href: "/teacher/students", icon: Users },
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
          { title: "Weakness Analysis", href: "/teacher/weaknesses", icon: AlertCircle },
          { title: "Prescriptions", href: "/teacher/prescriptions", icon: FileText },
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
