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
  title,
  description,
  action,
  className,
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 border-b border-[#E0E1DA] pb-5 sm:flex-row sm:items-end sm:justify-between",
        className
      )}
    >
      <div className="min-w-0">
        {typeof title === "string" ? (
          <h1 className="font-display text-[28px] font-semibold leading-[1.1] tracking-[-0.025em] text-[#1B1A22]">
            {title}
          </h1>
        ) : (
          title
        )}
        {description && (
          <div className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#6E6D78]">
            {description}
          </div>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
