"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { competitorApi, type CompetitorAlert } from "@/lib/api";
import { AlertTriangle, RefreshCw, Bell, ShieldAlert } from "lucide-react";

export default function BIAlertsPage() {
  const [alerts, setAlerts] = useState<CompetitorAlert[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try { setLoading(true); const d = await competitorApi.getAlerts(); setAlerts(Array.isArray(d) ? d : []); }
    catch { toast.error("Failed to load alerts"); }
    finally { setLoading(false); }
  };

  const criticalAlerts = alerts.filter(a => a.severity === "critical" || a.severity === "high").length;
  const unreadAlerts = alerts.filter(a => !a.is_read).length;

  if (loading) return <Skeleton className="h-64 rounded-xl" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2"><Bell className="h-6 w-6 text-amber-500" /><h1 className="text-2xl font-bold text-slate-900">Alerts</h1></div>
          <p className="text-slate-500 mt-1">Monitor intelligence alerts and notifications.</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchData}><RefreshCw className="h-4 w-4 mr-2" />Refresh</Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-slate-200/60 shadow-sm">
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-slate-500">Total Alerts</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{alerts.length}</p>
          </CardContent>
        </Card>
        <Card className="border-slate-200/60 shadow-sm">
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-slate-500">Unread</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{unreadAlerts}</p>
          </CardContent>
        </Card>
        <Card className="border-slate-200/60 shadow-sm">
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-slate-500">Critical/High</p>
            <p className="text-2xl font-bold text-red-600 mt-1">{criticalAlerts}</p>
          </CardContent>
        </Card>
      </div>

      {alerts.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400 text-sm">No alerts.</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {alerts.map((a) => (
            <Card key={a.id} className="border-slate-200/60 shadow-sm">
              <CardContent className="py-4">
                <div className="flex items-start gap-3">
                  <div className={`mt-1 p-1.5 rounded-lg ${a.severity === "critical" || a.severity === "high" ? "bg-red-50" : a.severity === "medium" ? "bg-amber-50" : "bg-slate-50"}`}>
                    {a.severity === "critical" || a.severity === "high" ? <ShieldAlert className="h-4 w-4 text-red-500" /> : <AlertTriangle className="h-4 w-4 text-amber-500" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-semibold text-sm text-slate-800">{a.title}</p>
                      {!a.is_read && <Badge className="text-[10px] h-5 bg-blue-500">New</Badge>}
                    </div>
                    {a.description && <p className="text-xs text-slate-500 line-clamp-2">{a.description}</p>}
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant="outline" className={`text-[10px] ${a.severity === "critical" ? "border-red-300 text-red-600" : a.severity === "high" ? "border-orange-300 text-orange-600" : a.severity === "medium" ? "border-amber-300 text-amber-600" : "border-slate-300 text-slate-600"}`}>
                        {a.severity}
                      </Badge>
                      <span className="text-[10px] text-slate-400">{new Date(a.created_at).toLocaleDateString()}</span>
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
