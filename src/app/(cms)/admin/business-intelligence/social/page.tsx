"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { competitorApi, type CompetitorSocialAccount } from "@/lib/api";
import { Radio, RefreshCw, Users, ExternalLink } from "lucide-react";

export default function BISocialMonitorPage() {
  const [accounts, setAccounts] = useState<CompetitorSocialAccount[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try { setLoading(true); const d = await competitorApi.getSocialAccounts(); setAccounts(Array.isArray(d) ? d : []); }
    catch { toast.error("Failed to load social accounts"); }
    finally { setLoading(false); }
  };

  const totalFollowers = accounts.reduce((s, a) => s + (a.followers || 0), 0);

  if (loading) return <Skeleton className="h-64 rounded-xl" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2"><Radio className="h-6 w-6 text-blue-500" /><h1 className="text-2xl font-bold text-slate-900">Social Monitoring</h1></div>
          <p className="text-slate-500 mt-1">Track competitor social media presence.</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchData}><RefreshCw className="h-4 w-4 mr-2" />Refresh</Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="border-slate-200/60 shadow-sm">
          <CardContent className="pt-6"><p className="text-sm font-medium text-slate-500">Total Accounts</p><p className="text-2xl font-bold text-slate-900 mt-1">{accounts.length}</p></CardContent>
        </Card>
        <Card className="border-slate-200/60 shadow-sm">
          <CardContent className="pt-6"><p className="text-sm font-medium text-slate-500">Total Followers</p><p className="text-2xl font-bold text-slate-900 mt-1">{totalFollowers.toLocaleString()}</p></CardContent>
        </Card>
      </div>

      {accounts.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400 text-sm">No social accounts tracked.</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {accounts.map((s) => (
            <Card key={s.id} className="border-slate-200/60 shadow-sm">
              <CardContent className="py-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Badge variant="outline" className="text-xs w-24 justify-center font-bold">{s.platform}</Badge>
                    <span className="font-semibold text-sm text-slate-800">{s.url.replace(/^https?:\/\//, "").replace(/\/$/, "").split("/")[0] || s.url}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    {s.followers !== undefined && s.followers !== null && (
                      <span className="text-sm text-slate-500 flex items-center gap-1"><Users className="h-3.5 w-3.5" />{s.followers.toLocaleString()}</span>
                    )}
                    {s.url && (
                      <a href={s.url} target="_blank" rel="noopener noreferrer"><Button variant="ghost" size="sm" className="h-8 w-8 p-0"><ExternalLink className="h-4 w-4 text-slate-400" /></Button></a>
                    )}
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
