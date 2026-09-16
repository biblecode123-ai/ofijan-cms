"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { competitorApi, type CompetitorFeature } from "@/lib/api";
import { Tags, RefreshCw, CheckCircle2, XCircle } from "lucide-react";

export default function FeatureTrackerPage() {
  const [features, setFeatures] = useState<CompetitorFeature[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try { setLoading(true); const d = await competitorApi.getFeatures(); setFeatures(Array.isArray(d) ? d : []); }
    catch (err: any) { toast.error(err?.message || "Failed to load features"); }
    finally { setLoading(false); }
  };

  const categories = [...new Set(features.map(f => f.feature_category || "Uncategorized"))];

  if (loading) return <Skeleton className="h-64 rounded-xl" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2"><Tags className="h-6 w-6 text-blue-500" /><h1 className="text-2xl font-bold text-slate-900">Feature Tracker</h1></div>
          <p className="text-slate-500 mt-1">Compare features across competitors.</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchData}><RefreshCw className="h-4 w-4 mr-2" />Refresh</Button>
      </div>

      {features.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400 text-sm">No features recorded.</CardContent></Card>
      ) : (
        <div className="space-y-6">
          {categories.map((cat) => {
            const catFeatures = features.filter(f => (f.feature_category || "Uncategorized") === cat);
            return (
              <Card key={cat} className="border-slate-200/60 shadow-sm">
                <CardHeader><CardTitle className="text-base">{cat}</CardTitle></CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {catFeatures.map((f) => (
                      <div key={f.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                        <div className="flex items-center gap-3">
                          {f.is_supported ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <XCircle className="h-4 w-4 text-slate-300" />}
                          <div>
                            <p className="font-semibold text-sm text-slate-800">{f.feature_name}</p>
                            {f.feature_category && <p className="text-xs text-slate-400">{f.feature_category}</p>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={f.is_supported ? "default" : "secondary"} className="text-[10px]">{f.is_supported ? "Supported" : "N/A"}</Badge>
                          {f.support_quality && <Badge variant="outline" className="text-[10px]">{f.support_quality}</Badge>}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
