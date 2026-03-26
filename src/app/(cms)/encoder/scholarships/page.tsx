"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { scholarshipApi, type Scholarship } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Plus, Loader2, Search, Calendar, MapPin, GraduationCap, ArrowRight } from "lucide-react";

export default function EncoderScholarshipsPage() {
  const router = useRouter();
  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    fetchScholarships();
  }, []);

  const fetchScholarships = async () => {
    try {
      setLoading(true);
      const data = await scholarshipApi.getAll();
      // Filter to show only active scholarships
      const activeScholarships = (data || []).filter((s: Scholarship) => s.is_active !== false);
      setScholarships(activeScholarships);
    } catch (err) {
      console.error("Failed to fetch scholarships:", err);
      toast.error("Failed to load scholarships");
    } finally {
      setLoading(false);
    }
  };

  const filteredScholarships = scholarships.filter((s) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      s.title?.toLowerCase().includes(query) ||
      s.country?.toLowerCase().includes(query) ||
      s.description?.toLowerCase().includes(query)
    );
  });

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "N/A";
    return new Date(dateStr).toLocaleDateString();
  };

  const isExpired = (dateStr?: string) => {
    if (!dateStr) return false;
    return new Date(dateStr) < new Date();
  };

  if (loading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-slate-500">Loading scholarships...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Scholarships</h1>
          <p className="text-slate-500">Browse available scholarship opportunities</p>
        </div>
        <Button 
          className="bg-[#594fb6] hover:bg-[#594fb6]/90 mt-4 sm:mt-0"
          onClick={() => router.push("/encoder/scholarships/create")}
        >
          <Plus className="mr-2 h-4 w-4" />
          Create Scholarship
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input
          placeholder="Search scholarships..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Scholarship Grid */}
      {filteredScholarships.length === 0 ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <GraduationCap className="h-12 w-12 text-slate-300 mb-4" />
            <p className="text-slate-500 font-medium">No scholarships found</p>
            <p className="text-sm text-slate-400">Create a new scholarship to get started</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredScholarships.map((scholarship) => (
            <Card key={scholarship.id} className="border-0 shadow-sm hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <CardTitle className="text-lg font-semibold line-clamp-2">
                    {scholarship.title}
                  </CardTitle>
                </div>
                <div className="flex gap-2 mt-2">
                  {scholarship.is_fully_funded && (
                    <Badge className="bg-blue-100 text-blue-700">Fully Funded</Badge>
                  )}
                  <Badge variant="outline" className="capitalize">
                    {scholarship.scholarship_type?.type_name || scholarship.type?.type_name || "Scholarship"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {scholarship.description && (
                  <p className="text-sm text-slate-600 line-clamp-2">
                    {scholarship.description}
                  </p>
                )}
                
                <div className="space-y-2 text-sm">
                  {scholarship.country && (
                    <div className="flex items-center gap-2 text-slate-500">
                      <MapPin className="h-4 w-4" />
                      <span>{scholarship.country}</span>
                    </div>
                  )}
                  <div className={`flex items-center gap-2 ${isExpired(scholarship.deadline) ? 'text-red-500' : 'text-slate-500'}`}>
                    <Calendar className="h-4 w-4" />
                    <span>Deadline: {formatDate(scholarship.deadline)}</span>
                  </div>
                  {scholarship.amount && (
                    <div className="font-medium text-green-600">
                      {scholarship.currency || "$"}{Number(scholarship.amount).toLocaleString()}
                    </div>
                  )}
                </div>

                {scholarship.application_link && (
                  <a
                    href={scholarship.application_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sm text-primary hover:underline mt-2"
                  >
                    View Application <ArrowRight className="h-3 w-3" />
                  </a>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
