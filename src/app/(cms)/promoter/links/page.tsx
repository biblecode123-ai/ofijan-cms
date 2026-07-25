"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import { fetchApi } from "@/lib/api";
import { toast } from "sonner";
import {
  Link2, Copy, Plus, ExternalLink, Globe, RefreshCw, AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ReferralLink {
  id: string;
  campaign: string;
  code: string;
  url: string;
  clicks_count?: number;
  conversions_count?: number;
  is_active: boolean;
  created_at: string;
}

export default function PromoterLinksPage() {
  const [copied, setCopied] = useState<string | null>(null);

  const { data: links, isLoading, error, refetch } = useQuery<ReferralLink[]>({
    queryKey: ["promoter", "links"],
    queryFn: () => fetchApi<ReferralLink[]>("/affiliate/links"),
    staleTime: 60 * 1000,
  });

  const handleCopy = async (url: string, id: string) => {
    try { await navigator.clipboard.writeText(url); setCopied(id); toast.success("Link copied!"); setTimeout(() => setCopied(null), 2000); }
    catch { toast.error("Failed to copy"); }
  };

  if (isLoading) return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      <Skeleton className="h-8 w-48 mb-2" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => <Card key={i}><CardContent className="p-5"><Skeleton className="h-3 w-20 mb-3" /><Skeleton className="h-8 w-16" /></CardContent></Card>)}
      </div>
    </div>
  );

  if (error) return (
    <div className="flex flex-col items-center justify-center h-96 gap-4">
      <AlertTriangle className="h-8 w-8 text-red-400" />
      <p className="font-bold text-slate-900">Failed to load referral links</p>
      <Button onClick={() => refetch()} variant="outline" size="sm"><RefreshCw className="h-4 w-4 mr-2" />Retry</Button>
    </div>
  );

  const totalClicks = links?.reduce((s, l) => s + (l.clicks_count || 0), 0) || 0;
  const totalSignups = links?.reduce((s, l) => s + (l.conversions_count || 0), 0) || 0;
  const convRate = totalClicks > 0 ? Math.round((totalSignups / totalClicks) * 100) : 0;

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Link2 className="h-6 w-6 text-[#594fb6]" />
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">My Referral Links</h1>
          </div>
          <p className="text-slate-500 font-medium text-sm mt-0.5">Create and manage your unique referral links</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()} className="border-slate-200 h-9 px-4 rounded-lg font-semibold">
            <RefreshCw className="h-4 w-4 mr-2" /> Refresh
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-extrabold text-slate-900">{links?.length || 0}</p><p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">Total Links</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-extrabold text-slate-900">{totalClicks.toLocaleString()}</p><p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">Total Clicks</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-extrabold text-slate-900">{totalSignups.toLocaleString()}</p><p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">Total Signups</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-extrabold text-emerald-600">{convRate}%</p><p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">Conversion Rate</p></CardContent></Card>
      </div>

      {/* Links List */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold">Referral Links</CardTitle>
          <CardDescription>Your campaign-specific referral links with performance stats</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {!links?.length ? (
            <div className="text-center py-12 text-sm text-slate-400">
              <Link2 className="h-10 w-10 text-slate-300 mx-auto mb-3" />
              No referral links yet. Create one to start tracking your referrals.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {links.map((link) => (
                <div key={link.id} className="p-4 hover:bg-slate-50/50 transition-colors">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Globe className="h-4 w-4 text-[#594fb6]" />
                        <h3 className="font-semibold text-slate-900 text-sm">{link.campaign || "Referral Link"}</h3>
                        <Badge variant="outline" className="text-[10px] bg-slate-50 text-slate-600 border-slate-200">{link.code}</Badge>
                        <Badge variant="outline" className={cn("text-[10px]", link.is_active ? "bg-emerald-50 text-emerald-700 border-emerald-100" : "bg-slate-50 text-slate-400 border-slate-200")}>
                          {link.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <code className="text-xs bg-slate-100 px-2 py-1 rounded text-slate-600 truncate max-w-[300px]">{link.url || `https://ofijan.com/register?ref=${link.code}`}</code>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleCopy(link.url || `https://ofijan.com/register?ref=${link.code}`, link.id)} title="Copy link">
                          <Copy className={cn("h-3.5 w-3.5", copied === link.id ? "text-emerald-500" : "text-slate-400")} />
                        </Button>
                        {link.url && (
                          <a href={link.url} target="_blank" rel="noopener noreferrer" className="text-slate-300 hover:text-[#594fb6] transition-colors">
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-center"><p className="text-sm font-bold text-slate-900">{link.clicks_count || 0}</p><p className="text-[9px] text-slate-400 uppercase tracking-wider">Clicks</p></div>
                      <div className="text-center"><p className="text-sm font-bold text-slate-900">{link.conversions_count || 0}</p><p className="text-[9px] text-slate-400 uppercase tracking-wider">Signups</p></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
