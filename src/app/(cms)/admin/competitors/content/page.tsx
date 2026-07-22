"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { competitorApi, type CompetitorContent } from "@/lib/api";
import { Newspaper, RefreshCw, ExternalLink } from "lucide-react";

export default function ContentMonitorPage() {
  const [items, setItems] = useState<CompetitorContent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try { setLoading(true); const d = await competitorApi.getContentItems(); setItems(Array.isArray(d) ? d : []); }
    catch { toast.error("Failed to load content"); }
    finally { setLoading(false); }
  };

  if (loading) return <Skeleton className="h-64 rounded-xl" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2"><Newspaper className="h-6 w-6 text-purple-500" /><h1 className="text-2xl font-bold text-slate-900">Content Monitor</h1></div>
          <p className="text-slate-500 mt-1">Track competitor content, blog posts, and publications.</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchData}><RefreshCw className="h-4 w-4 mr-2" />Refresh</Button>
      </div>

      {items.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400 text-sm">No content tracked.</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {items.map((c) => (
            <Card key={c.id} className="border-slate-200/60 shadow-sm">
              <CardContent className="py-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      {c.content_type && <Badge variant="outline" className="text-[10px]">{c.content_type}</Badge>}
                      {c.published_at && <span className="text-[10px] text-slate-400">{new Date(c.published_at).toLocaleDateString()}</span>}
                    </div>
                    <p className="font-semibold text-sm text-slate-800">{c.title}</p>
                    {c.summary && <p className="text-xs text-slate-500 mt-1">{c.summary}</p>}
                    {c.engagement_count !== undefined && c.engagement_count !== null && (
                      <p className="text-[10px] text-slate-400 mt-1">{c.engagement_count.toLocaleString()} engagements</p>
                    )}
                  </div>
                  {c.url && (
                    <a href={c.url} target="_blank" rel="noopener noreferrer" className="shrink-0 ml-3">
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0"><ExternalLink className="h-4 w-4 text-slate-400" /></Button>
                    </a>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
