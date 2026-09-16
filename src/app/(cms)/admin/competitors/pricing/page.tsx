"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { competitorApi, type PricingPlan } from "@/lib/api";
import { DollarSign, RefreshCw } from "lucide-react";

export default function PricingWatchPage() {
  const [plans, setPlans] = useState<PricingPlan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try { setLoading(true); const d = await competitorApi.getPricingPlans(); setPlans(Array.isArray(d) ? d : []); }
    catch (err: any) { toast.error(err?.message || "Failed to load pricing plans"); }
    finally { setLoading(false); }
  };

  if (loading) return <Skeleton className="h-64 rounded-xl" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2"><DollarSign className="h-6 w-6 text-green-500" /><h1 className="text-2xl font-bold text-slate-900">Pricing Watch</h1></div>
          <p className="text-slate-500 mt-1">Monitor competitor pricing plans and changes.</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchData}><RefreshCw className="h-4 w-4 mr-2" />Refresh</Button>
      </div>

      {plans.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400 text-sm">No pricing plans recorded.</CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {plans.map((p) => (
            <Card key={p.id} className={`border ${p.is_popular ? "border-[#594fb6] ring-1 ring-[#594fb6]/20" : "border-slate-200/60"} shadow-sm`}>
              <CardContent className="pt-6">
                <div className="flex items-start justify-between mb-3">
                  <Badge variant="outline" className="text-[10px]">ID: {p.competitor_id}</Badge>
                  {p.is_popular && <Badge className="bg-[#594fb6] text-[10px]">Popular</Badge>}
                </div>
                <h3 className="font-bold text-slate-900 text-lg">{p.plan_name}</h3>
                <div className="mt-2">
                  {p.price_monthly && <p className="text-3xl font-bold text-slate-900">${p.price_monthly}<span className="text-sm font-normal text-slate-400">/mo</span></p>}
                  {p.price_yearly && <p className="text-sm text-slate-400 mt-1">${p.price_yearly}/year</p>}
                </div>
                {p.description && <p className="text-xs text-slate-500 mt-3">{p.description}</p>}
                {p.is_popular && <Badge className="text-[10px] mt-2 bg-amber-100 text-amber-700">Popular</Badge>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
