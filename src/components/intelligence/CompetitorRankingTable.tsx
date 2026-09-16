"use client";

import React, { memo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  Trophy, TrendingUp, Building2, Globe, Users, Medal,
  Crown, Zap, Target, Layers,
} from "lucide-react";

export interface RankingItem {
  rank: number;
  competitor_id: number;
  name: string;
  slug: string;
  logo?: string | null;
  country?: string | null;
  overall_score: number;
  tier: string;
  category_breakdown?: Record<string, { score: number; weight: number }> | null;
  calculated_at?: string;
}

interface CompetitorRankingTableProps {
  rankings?: RankingItem[];
  totalCompetitors?: number;
  tierDistribution?: Record<string, number>;
  isLoading?: boolean;
}

const TIER_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  leader: { label: "Leader", color: "bg-amber-50 text-amber-700 border-amber-100", icon: Crown },
  challenger: { label: "Challenger", color: "bg-blue-50 text-blue-700 border-blue-100", icon: Zap },
  niche: { label: "Niche", color: "bg-purple-50 text-purple-700 border-purple-100", icon: Target },
  emerging: { label: "Emerging", color: "bg-emerald-50 text-emerald-700 border-emerald-100", icon: TrendingUp },
};

const CATEGORY_LABELS: Record<string, string> = {
  social_media: "Social Media",
  product: "Product",
  features: "Features",
  market_presence: "Market Presence",
};

export const CompetitorRankingTable = memo(function CompetitorRankingTable({
  rankings,
  totalCompetitors,
  tierDistribution,
  isLoading,
}: CompetitorRankingTableProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader><Skeleton className="h-5 w-40" /><Skeleton className="h-3 w-60" /></CardHeader>
        <CardContent className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  if (!rankings?.length) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-bold">
            <Trophy className="h-4 w-4 text-[#594fb6]" />
            Competitor Rankings
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-40 text-slate-400 text-sm">
            No rankings yet. Calculate scores to see competitor rankings.
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <Trophy className="h-4 w-4 text-[#594fb6]" />
              Competitor Rankings
            </CardTitle>
            <CardDescription>
              {totalCompetitors ?? rankings.length} competitors tracked
            </CardDescription>
          </div>
          {tierDistribution && (
            <div className="flex items-center gap-2">
              {Object.entries(tierDistribution).map(([tier, count]) => {
                const cfg = TIER_CONFIG[tier] || TIER_CONFIG.emerging;
                const Icon = cfg.icon;
                return (
                  <Badge key={tier} className={cn("gap-1 text-[9px]", cfg.color)}>
                    <Icon className="h-2.5 w-2.5" />
                    {cfg.label}: {count}
                  </Badge>
                );
              })}
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/50">
                <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4 text-left">Rank</th>
                <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4 text-left">Competitor</th>
                <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4 text-left">Tier</th>
                <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4 text-left">Score</th>
                <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4 text-left hidden md:table-cell">Categories</th>
              </tr>
            </thead>
            <tbody>
              {rankings.map((item) => {
                const tierCfg = TIER_CONFIG[item.tier] || TIER_CONFIG.emerging;
                const TierIcon = tierCfg.icon;
                const isTop3 = item.rank <= 3;

                return (
                  <tr
                    key={item.competitor_id}
                    className={cn(
                      "border-b border-slate-50 hover:bg-slate-50/50 transition-colors",
                      isTop3 && "bg-amber-50/30"
                    )}
                  >
                    <td className="py-3 px-4">
                      <div className={cn(
                        "flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold",
                        item.rank === 1 ? "bg-amber-100 text-amber-700" :
                        item.rank === 2 ? "bg-slate-100 text-slate-600" :
                        item.rank === 3 ? "bg-orange-100 text-orange-700" :
                        "bg-slate-50 text-slate-400"
                      )}>
                        {isTop3 ? <Medal className={cn(
                          "h-3.5 w-3.5",
                          item.rank === 1 ? "text-amber-500" :
                          item.rank === 2 ? "text-slate-400" : "text-orange-500"
                        )} /> : item.rank}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-[#594fb6]/10 flex items-center justify-center text-[#594fb6] text-xs font-bold">
                          {item.name?.charAt(0)?.toUpperCase() || "?"}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900 text-sm">{item.name}</p>
                          {item.country && (
                            <p className="text-[10px] text-slate-400">{item.country}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <Badge className={cn("gap-1 text-[10px]", tierCfg.color)}>
                        <TierIcon className="h-2.5 w-2.5" />
                        {tierCfg.label}
                      </Badge>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-20 bg-slate-100 rounded-full h-2">
                          <div
                            className="h-full rounded-full bg-[#594fb6] transition-all"
                            style={{ width: `${item.overall_score}%` }}
                          />
                        </div>
                        <span className="text-xs font-bold text-slate-700">{item.overall_score}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 hidden md:table-cell">
                      <div className="flex flex-wrap gap-1">
                        {item.category_breakdown && Object.entries(item.category_breakdown).map(([cat, val]) => (
                          <Badge key={cat} variant="outline" className="text-[9px] text-slate-500">
                            {CATEGORY_LABELS[cat] || cat}: {val.score}
                          </Badge>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
});
