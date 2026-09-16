"use client";

import React from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import {
  Users,
  BookOpen,
  CreditCard,
  Briefcase,
  Sparkles,
  Send,
  History,
  Terminal,
  BarChart3,
  Palette,
  Settings,
  ChevronRight,
} from "lucide-react";

const settingsSections = [
  {
    id: "guest",
    title: "Guest Access",
    description: "Control public availability and guest viewing limits",
    icon: Users,
    href: "/admin/settings/guest",
    color: "text-blue-600",
    bg: "bg-blue-50",
  },
  {
    id: "exam",
    title: "Exam Settings",
    description: "Configure global exam behavior and scoring rules",
    icon: BookOpen,
    href: "/admin/settings/exam",
    color: "text-emerald-600",
    bg: "bg-emerald-50",
  },
  {
    id: "payments",
    title: "Payments",
    description: "Review student payment proofs and activate premium",
    icon: CreditCard,
    href: "/admin/settings/payments",
    color: "text-amber-600",
    bg: "bg-amber-50",
  },
  {
    id: "plans",
    title: "Subscription Plans",
    description: "Design and manage premium subscription tiers",
    icon: Briefcase,
    href: "/admin/settings/plans",
    color: "text-purple-600",
    bg: "bg-purple-50",
  },
  {
    id: "ai",
    title: "AI Configuration",
    description: "Configure AI providers, API keys, and features",
    icon: Sparkles,
    href: "/admin/settings/ai",
    color: "text-violet-600",
    bg: "bg-violet-50",
  },
  {
    id: "telegram",
    title: "Telegram",
    description: "Configure bot integration and channel routing",
    icon: Send,
    href: "/admin/settings/telegram",
    color: "text-sky-600",
    bg: "bg-sky-50",
  },
  {
    id: "import-history",
    title: "Import History",
    description: "View all past AI import sessions and their results",
    icon: History,
    href: "/admin/settings/import-history",
    color: "text-indigo-600",
    bg: "bg-indigo-50",
  },
  {
    id: "ai-logs",
    title: "AI Logs",
    description: "Monitor AI processing requests, responses, and errors",
    icon: Terminal,
    href: "/admin/settings/ai-logs",
    color: "text-rose-600",
    bg: "bg-rose-50",
  },
  {
    id: "bi",
    title: "Business Intelligence",
    description: "Analytics and reporting configuration",
    icon: BarChart3,
    href: "/admin/settings/bi",
    color: "text-teal-600",
    bg: "bg-teal-50",
  },
  {
    id: "design-tokens",
    title: "Design System",
    description: "Census design language: palette, type scale and component states",
    icon: Palette,
    href: "/admin/settings/design-tokens",
    color: "text-stone-700",
    bg: "bg-stone-100",
  },
];

export default function AdminSettingsPage() {
  return (
    <div className="space-y-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2.5 bg-primary/10 rounded-2xl">
            <Settings className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
              Admin Settings
            </h1>
            <p className="text-slate-500 mt-0.5">
              Configure and manage your platform settings
            </p>
          </div>
        </div>
      </div>

      {/* Settings Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {settingsSections.map((section) => {
          const Icon = section.icon;
          return (
            <Link key={section.id} href={section.href}>
              <Card className="group border border-slate-200 hover:border-primary/30 hover:shadow-lg transition-all duration-300 cursor-pointer rounded-2xl overflow-hidden">
                <CardContent className="p-6 flex items-start gap-4">
                  <div
                    className={`p-3 rounded-xl ${section.bg} group-hover:scale-110 transition-transform duration-300`}
                  >
                    <Icon className={`h-5 w-5 ${section.color}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-slate-900 group-hover:text-primary transition-colors">
                        {section.title}
                      </h3>
                      <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-primary group-hover:translate-x-1 transition-all" />
                    </div>
                    <p className="text-sm text-slate-500 mt-1 line-clamp-2">
                      {section.description}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
