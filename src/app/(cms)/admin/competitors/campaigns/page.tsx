"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { competitorApi, type CompetitorCampaign } from "@/lib/api";
import { Telescope, RefreshCw, Calendar } from "lucide-react";

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<CompetitorCampaign[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try { setLoading(true); const d = await competitorApi.getCampaigns(); setCampaigns(Array.isArray(d) ? d : []); }
    catch (err: any) { toast.error(err?.message || "Failed to load campaigns"); }
    finally { setLoading(false); }
  };

  const activeCampaigns = campaigns.filter(c => c.is_active).length;

  if (loading) return <Skeleton className="h-64 rounded-xl" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2"><Telescope className="h-6 w-6 text-primary" /><h1 className="text-2xl font-bold text-slate-900">Marketing Campaigns</h1></div>
          <p className="text-slate-500 mt-1">Track competitor marketing and promotional campaigns.</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchData}><RefreshCw className="h-4 w-4 mr-2" />Refresh</Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Total Campaigns", value: campaigns.length },
          { label: "Active", value: activeCampaigns },
          { label: "Inactive", value: campaigns.length - activeCampaigns },
        ].map((s, i) => (
          <Card key={i} className="border-slate-200/60 shadow-sm">
            <CardContent className="pt-6"><p className="text-sm font-medium text-slate-500">{s.label}</p><p className="text-2xl font-bold text-slate-900 mt-1">{s.value}</p></CardContent>
          </Card>
        ))}
      </div>

      {campaigns.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400 text-sm">No campaigns tracked.</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {campaigns.map((c) => (
            <Card key={c.id} className="border-slate-200/60 shadow-sm">
              <CardContent className="py-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-semibold text-sm text-slate-800">{c.campaign_name}</p>
                      <Badge variant={c.is_active ? "default" : "secondary"} className="text-[10px]">{c.is_active ? "Active" : "Inactive"}</Badge>
                    </div>
                    {c.description && <p className="text-xs text-slate-500">{c.description}</p>}
                    <div className="flex items-center gap-3 mt-2 text-[10px] text-slate-400">
                      {c.campaign_type && <Badge variant="outline" className="text-[10px]">{c.campaign_type}</Badge>}
                      {c.start_date && <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{new Date(c.start_date).toLocaleDateString()}</span>}
                      {c.end_date && <span>→ {new Date(c.end_date).toLocaleDateString()}</span>}
                      {c.budget && <span className="font-semibold text-slate-600">{c.budget}</span>}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
