"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { competitorApi, type Competitor, type CompetitorCategory } from "@/lib/api";
import { Crosshair, RefreshCw, Plus, ExternalLink, Globe } from "lucide-react";
import Link from "next/link";

export default function BICompetitorsPage() {
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [categories, setCategories] = useState<CompetitorCategory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [compData, catData] = await Promise.all([
        competitorApi.getAll(),
        competitorApi.getCategories(),
      ]);
      setCompetitors(Array.isArray(compData) ? compData : []);
      setCategories(Array.isArray(catData) ? catData : []);
    } catch {
      toast.error("Failed to load competitors");
    } finally { setLoading(false); }
  };

  if (loading) return <Skeleton className="h-64 rounded-xl" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Crosshair className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold text-slate-900">Competitors</h1>
          </div>
          <p className="text-slate-500 mt-1">Track and manage competitor intelligence.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={fetchData}>
            <RefreshCw className="h-4 w-4 mr-2" /> Refresh
          </Button>
          <Link href="/admin/competitors/list">
            <Button size="sm">
              <Plus className="mr-2 h-4 w-4" /> Manage Competitors
            </Button>
          </Link>
        </div>
      </div>

      <Card className="border-slate-200/60 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">All Competitors</CardTitle>
        </CardHeader>
        <CardContent>
          {competitors.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-sm">No competitors tracked yet.</div>
          ) : (
            <div className="space-y-3">
              {competitors.map((c) => {
                const cat = categories.find(cat => cat.id === c.category_id);
                return (
                  <div key={c.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-lg bg-[#594fb6]/10 flex items-center justify-center text-[#594fb6] font-bold text-sm">
                        {c.name?.charAt(0) || "?"}
                      </div>
                      <div>
                        <Link href={`/admin/competitors/${c.id}`} className="font-semibold text-slate-900 hover:text-[#594fb6] text-sm">{c.name}</Link>
                        <div className="flex items-center gap-2 mt-0.5">
                          {cat && <Badge variant="outline" className="text-[10px]">{cat.name}</Badge>}
                          {c.funding_stage && <span className="text-[10px] text-slate-400">{c.funding_stage}</span>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {c.website && (
                        <a href={c.website} target="_blank" rel="noopener noreferrer">
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                            <Globe className="h-4 w-4 text-slate-400" />
                          </Button>
                        </a>
                      )}
                      <Link href={`/admin/competitors/${c.id}`}>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                          <ExternalLink className="h-4 w-4 text-slate-400" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
