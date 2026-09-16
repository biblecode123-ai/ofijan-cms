import React from "react";
import { cn } from "@/lib/utils";

interface SectionHeaderProps {
  icon?: React.ElementType;
  title: string | React.ReactNode;
  description?: string | React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  iconClassName?: string;
}

export function SectionHeader({
  icon: Icon,
  title,
  description,
  action,
  className,
  iconClassName,
}: SectionHeaderProps) {
  return (
    <div className={cn("flex items-start justify-between gap-4", className)}>
      <div className="flex items-center gap-3 min-w-0">
        {Icon && (
          <div className={cn("p-2.5 rounded-xl bg-indigo-500/10 text-indigo-600 shrink-0", iconClassName)}>
            <Icon className="h-5 w-5" />
          </div>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {typeof title === "string" ? (
              <h2 className="text-lg font-extrabold text-slate-900">{title}</h2>
            ) : (
              title
            )}
          </div>
          {description && (
            <div className="text-sm text-slate-500 mt-0.5">
              {typeof description === "string" ? description : description}
            </div>
          )}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
