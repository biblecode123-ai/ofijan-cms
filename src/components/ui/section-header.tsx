"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface SectionHeaderProps {
  /** The icon element (e.g. `<Shield className="h-5 w-5" />`) */
  icon: React.ReactNode;
  /** CSS classes for the icon wrapper div (controls background + icon color) */
  iconWrapperClass?: string;
  /** Section title — accepts plain text or shadcn components like `<CardTitle>` */
  title: React.ReactNode;
  /** Section description — accepts plain text or shadcn components like `<CardDescription>` */
  description?: React.ReactNode;
  /** Additional classes on the outer container */
  className?: string;
  /** If true, renders inside a CardHeader context (no border, smaller, larger icon space) */
  card?: boolean;
}

/**
 * Reusable section header used across admin pages.
 * Renders an icon in a colored rounded wrapper + title + description.
 *
 * Variant A (default, inside a section/form):
 *   <SectionHeader icon={<UserIcon className="h-5 w-5" />}
 *                  iconWrapperClass="bg-indigo-50 text-indigo-600"
 *                  title="Profile Details"
 *                  description="Enter basic info." />
 *
 * Variant B (card variant, inside CardHeader):
 *   <SectionHeader icon={<User className="h-6 w-6" />}
 *                  iconWrapperClass="bg-indigo-50 text-indigo-600"
 *                  title="Profile Details"
 *                  description="Enter basic info."
 *                  card />
 */
export function SectionHeader({
  icon,
  iconWrapperClass,
  title,
  description,
  className,
  card = false,
}: SectionHeaderProps) {
  const cardStyle = card
    ? { iconWrapper: "p-2.5 rounded-2xl", titleClass: "text-xl font-bold text-slate-900", descClass: "text-sm text-slate-500", gap: "mb-1" }
    : { iconWrapper: "p-2 rounded-xl", titleClass: "font-bold text-slate-900", descClass: "text-xs text-slate-500", gap: "pb-3 border-b border-slate-100" };

  return (
    <div className={cn("flex items-center gap-3", cardStyle.gap, className)}>
      <div className={cn(cardStyle.iconWrapper, iconWrapperClass)}>
        {icon}
      </div>
      <div>
        <h3 className={cardStyle.titleClass}>{title}</h3>
        {description && <p className={cardStyle.descClass}>{description}</p>}
      </div>
    </div>
  );
}
