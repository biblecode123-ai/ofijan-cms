import { memo } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { LucideIcon, TrendingUp, TrendingDown } from "lucide-react";

interface StatsCardProps {
  key?: React.Key;
  title: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  icon: LucideIcon;
  iconColor?: string;
  className?: string;
}

export const StatsCard = memo(function StatsCard({
  title,
  value,
  change,
  changeLabel = "vs last month",
  icon: Icon,
  iconColor = "bg-primary",
  className,
}: StatsCardProps) {
  const isPositive = change && change > 0;
  const isNegative = change && change < 0;

  return (
    <Card className={cn("dashboard-card border-none overflow-hidden group", className)}>
      <CardContent className="p-6 relative">
        {/* Background Accent */}
        <div className={cn(
          "absolute -right-4 -top-4 w-24 h-24 blur-3xl opacity-10 rounded-full transition-all duration-500 group-hover:opacity-20",
          iconColor
        )} />
        
        <div className="flex items-center justify-between relative z-10">
          <div className="flex-1">
            <p className="text-[13px] font-semibold text-slate-400 uppercase tracking-wider mb-1">{title}</p>
            <div className="flex items-baseline gap-2">
              <p className="text-3xl font-extrabold text-brand-dark tracking-tight">{value}</p>
            </div>
            
            {change !== undefined && (
              <div className="mt-4 flex items-center gap-2">
                <div
                  className={cn(
                    "flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs font-bold",
                    isPositive && "bg-emerald-50 text-emerald-600",
                    isNegative && "bg-red-50 text-red-500",
                    !isPositive && !isNegative && "bg-slate-50 text-slate-500"
                  )}
                >
                  {isPositive && <TrendingUp className="h-3 w-3" />}
                  {isNegative && <TrendingDown className="h-3 w-3" />}
                  {isPositive && "+"}
                  {change}%
                </div>
                <span className="text-[11px] font-medium text-slate-400">{changeLabel}</span>
              </div>
            )}
          </div>
          
          <div
            className={cn(
              "flex h-14 w-14 items-center justify-center rounded-2xl shadow-lg transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3",
              iconColor,
              "bg-opacity-90 backdrop-blur-sm"
            )}
          >
            <Icon className="h-7 w-7 text-white" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
});
