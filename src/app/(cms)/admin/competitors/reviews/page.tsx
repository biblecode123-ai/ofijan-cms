"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { competitorApi, type CompetitorReview } from "@/lib/api";
import { Star, RefreshCw } from "lucide-react";

export default function ReviewsPage() {
  const [reviews, setReviews] = useState<CompetitorReview[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try { setLoading(true); const d = await competitorApi.getReviews(); setReviews(Array.isArray(d) ? d : []); }
    catch { toast.error("Failed to load reviews"); }
    finally { setLoading(false); }
  };

  const avgRating = reviews.length > 0 ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1) : "0";

  if (loading) return <Skeleton className="h-64 rounded-xl" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2"><Star className="h-6 w-6 text-yellow-500" /><h1 className="text-2xl font-bold text-slate-900">Competitor Reviews</h1></div>
          <p className="text-slate-500 mt-1">User reviews and ratings for competitor products.</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchData}><RefreshCw className="h-4 w-4 mr-2" />Refresh</Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Total Reviews", value: reviews.length },
          { label: "Average Rating", value: avgRating, icon: Star },
          { label: "Verified", value: reviews.filter(r => r.is_verified).length },
        ].map((s, i) => (
          <Card key={i} className="border-slate-200/60 shadow-sm">
            <CardContent className="pt-6">
              <p className="text-sm font-medium text-slate-500">{s.label}</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {reviews.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400 text-sm">No reviews recorded.</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <Card key={r.id} className="border-slate-200/60 shadow-sm">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="flex">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} className={`h-4 w-4 ${i < r.rating ? "text-yellow-400 fill-yellow-400" : "text-slate-200"}`} />
                      ))}
                    </div>
                    <span className="text-sm font-bold text-slate-800">{r.rating}/5</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {r.source && <Badge variant="outline" className="text-[10px]">{r.source}</Badge>}
                    {r.is_verified && <Badge className="bg-emerald-100 text-emerald-700 text-[10px]">Verified</Badge>}
                  </div>
                </div>
                {r.title && <p className="font-semibold text-sm text-slate-800">{r.title}</p>}
                {r.content && <p className="text-sm text-slate-500 mt-1">{r.content}</p>}
                <div className="flex items-center gap-4 mt-2 text-xs text-slate-400">
                  {r.reviewer_name && <span>by {r.reviewer_name}</span>}
                  {r.reviewed_at && <span>{new Date(r.reviewed_at).toLocaleDateString()}</span>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
