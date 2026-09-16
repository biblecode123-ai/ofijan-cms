import React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { CircleDot } from "lucide-react";

const DOMAIN_CONFIG: Record<string, { bg: string; text: string; label: string }> = {
  cognitive: { bg: "bg-blue-100", text: "text-blue-700", label: "Cog" },
  attitude: { bg: "bg-amber-100", text: "text-amber-700", label: "Att" },
  psychomotor: { bg: "bg-purple-100", text: "text-purple-700", label: "Psy" },
};

interface DomainBadgeProps {
  domain: string;
  count?: number;
  className?: string;
}

export function DomainBadge({ domain, count, className }: DomainBadgeProps) {
  const dc = DOMAIN_CONFIG[domain?.toLowerCase()];
  if (!dc || (count !== undefined && count === 0)) return null;

  return (
    <Badge
      variant="outline"
      className={cn(
        "text-[10px] font-semibold border-0 gap-1",
        dc.bg,
        dc.text,
        className
      )}
    >
      <CircleDot className="h-2.5 w-2.5" />
      {dc.label}
      {count !== undefined && <span className="font-bold">{count}</span>}
    </Badge>
  );
}
