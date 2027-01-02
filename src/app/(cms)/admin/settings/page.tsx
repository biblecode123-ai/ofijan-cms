"use client";

import React from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import {
  Users,
  BookOpen,
  ClipboardCheck,
  CreditCard,
  Briefcase,
  Sparkles,
  Send,
  History,
  Terminal,
  BarChart3,
  Palette,
  Settings,
  SlidersHorizontal,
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
    id: "diagnostic",
    title: "Diagnostic Assessment",
    description: "Control first-registration diagnostic availability and question selection",
    icon: ClipboardCheck,
    href: "/admin/diagnostics/settings",
    color: "text-violet-600",
    bg: "bg-violet-50",
  },
  {
    id: "payments",
    title: "Payments",
    description: "Review student payment proofs and activate premium",
    icon: CreditCard,
    href: "/admin/payments",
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
    id: "features",
    title: "Feature Access",
    description: "Choose which features are free and which need premium",
    icon: SlidersHorizontal,
    href: "/admin/settings/features",
    color: "text-fuchsia-600",
    bg: "bg-fuchsia-50",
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
    <div className="mx-auto max-w-[1480px] space-y-6 pb-12">
      {/* Masthead */}
      <header className="cms-hero px-6 py-7 sm:px-8">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#D99A1E]">
          Workspace
        </p>
        <div className="mt-2 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[#F7F6F1] sm:text-[34px]">
              Settings
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/55">
              Control access, exams, payments, AI tools, and the platform look from one place.
            </p>
          </div>
          <span className="font-mono text-[11px] text-white/50">
            {settingsSections.length} sections
          </span>
        </div>
      </header>

      {/* Settings Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {settingsSections.map((section) => {
          const Icon = section.icon;
          return (
            <Link key={section.id} href={section.href} className="group">
              <div className="cms-kpi flex h-full items-start gap-4 p-5 transition-colors group-hover:border-[#BFC2B7]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#14122B] text-[#D99A1E]">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-[17px] font-semibold tracking-[-0.015em] text-[#1B1A22]">
                      {section.title}
                    </h3>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#C9CBC1] transition-colors group-hover:text-[#594fb6]" />
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-[#6E6D78]">
                    {section.description}
                  </p>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
