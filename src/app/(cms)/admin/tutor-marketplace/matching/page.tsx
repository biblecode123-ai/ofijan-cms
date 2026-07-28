"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import { fetchApi } from "@/lib/api";
import { toast } from "sonner";
import {
  Bot, RefreshCw, Star, Users, MapPin, DollarSign,
  GraduationCap, Target, ArrowRight, Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import Link from "next/link";

export default function SmartMatchingPage() {
  const [requestId, setRequestId] = useState<string>("");
  const [searchId, setSearchId] = useState("");

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["tutor-matching", searchId],
    queryFn: () => fetchApi<any>(`/admin/tutor-requests/${searchId}/matching`),
    enabled: !!searchId,
    staleTime: 30_000,
  });

  const handleSearch = () => {
    if (!requestId.trim()) {
      toast.error("Please enter a request ID");
      return;
    }
    setSearchId(requestId.trim());
  };

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Bot className="h-6 w-6 text-[#594fb6]" />
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Smart Matching</h1>
          </div>
          <p className="text-slate-500 font-medium text-sm mt-0.5">AI-powered tutor recommendation engine</p>
        </div>
        <Link href="/admin/tutor-marketplace/requests">
          <Button variant="outline" size="sm" className="border-slate-200 rounded-lg">
            <Target className="h-4 w-4 mr-2" /> View Requests
          </Button>
        </Link>
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <p className="text-xs font-bold text-slate-700 mb-1.5">Enter Tutor Request ID</p>
              <input
                type="number"
                value={requestId}
                onChange={(e) => setRequestId(e.target.value)}
                placeholder="e.g. 1"
                className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#594fb6]/20 focus:border-[#594fb6]"
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              />
            </div>
            <Button onClick={handleSearch} className="bg-[#594fb6] hover:bg-[#4a41a0] text-white rounded-lg h-10 border-none">
              <Bot className="h-4 w-4 mr-2" /> Find Matches
            </Button>
          </div>
        </CardContent>
      </Card>

      {isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}><CardContent className="p-5"><Skeleton className="h-20 w-full rounded-xl" /></CardContent></Card>
          ))}
        </div>
      )}

      {data?.recommendations && data.recommendations.length > 0 && (
        <>
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">
              <Sparkles className="h-4 w-4 inline mr-1 text-amber-400" />
              Sorted by match score
            </p>
          </div>
          <div className="space-y-3">
            {data.recommendations.map((rec: any, i: number) => (
              <Card key={rec.id} className="rounded-2xl border-slate-100 shadow-sm hover:shadow-md transition-all">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center justify-center h-14 w-14 rounded-full bg-[#594fb6] text-white font-bold text-lg">
                        {rec.tutor_profile?.user?.name?.charAt(0) || "T"}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-slate-900">{rec.tutor_profile?.user?.name || "Tutor"}</h3>
                          <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-100">
                            #{i + 1} Match
                          </Badge>
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                          <span className="flex items-center gap-1"><Star className="h-3 w-3 text-amber-400" /> {rec.tutor_rating || "N/A"}</span>
                          <span>{rec.years_experience || 0}yr exp</span>
                          {rec.distance_km && <span>{rec.distance_km.toFixed(1)}km away</span>}
                        </div>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {(rec.tutor_profile?.subjects || []).map((s: any, j: number) => (
                            <span key={j} className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium">
                              {s.subject_name || s}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-extrabold text-[#594fb6]">{Math.round(rec.overall_score)}%</div>
                      <p className="text-[10px] text-slate-400">match score</p>
                      <p className="text-sm font-bold text-slate-900 mt-1">{rec.hourly_rate ? `${rec.hourly_rate} ETB/hr` : "N/A"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 mt-3 pt-3 border-t border-slate-50 text-[10px] text-slate-500">
                    <span>Subject: {rec.subject_match_score}%</span>
                    <span>Grade: {rec.grade_match_score}%</span>
                    <span>Rating: {rec.rating_score}%</span>
                    <span>Experience: {rec.experience_score}%</span>
                    <span>Rate Fit: {rec.hourly_rate_fit_score}%</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {searchId && !isLoading && data?.recommendations?.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <Bot className="h-12 w-12 text-slate-200 mx-auto mb-3" />
            <p className="text-slate-900 font-bold">No matching results</p>
            <p className="text-slate-500 text-sm mt-1">No recommendations found for this request</p>
          </CardContent>
        </Card>
      )}

      {!searchId && (
        <Card>
          <CardContent className="py-12 text-center">
            <Sparkles className="h-12 w-12 text-slate-200 mx-auto mb-3" />
            <p className="text-slate-900 font-bold">Enter a Request ID</p>
            <p className="text-slate-500 text-sm mt-1">Enter a tutor request ID above to see AI-powered matching results</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
