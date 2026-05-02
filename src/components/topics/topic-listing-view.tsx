"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { topicApi } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Library, 
  Search, 
  Loader2, 
  ChevronRight, 
  BookOpen,
} from "lucide-react";

interface TopicListingViewProps {
  role: "admin" | "teacher" | "encoder";
}

export function TopicListingView({ role }: TopicListingViewProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [topics, setTopics] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchTopics();
  }, []);

  const fetchTopics = async () => {
    try {
      setLoading(true);
      const data = await topicApi.getWithCount();
      if (data && Array.isArray(data)) {
        setTopics(data);
      }
    } catch (err: any) {
      setError(err.message || "Failed to load topics");
    } finally {
      setLoading(false);
    }
  };

  const filteredTopics = topics.filter(t => 
    t.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-[#594fb6]" />
          <p className="text-slate-500">Loading topics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Browse Topics</h1>
          <p className="text-slate-500">View all available topics and their question counts</p>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input
          placeholder="Search topics..."
          className="pl-10"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredTopics.map((topic) => (
          <Card 
            key={topic.id} 
            className="border-0 shadow-sm hover:shadow-md transition-all cursor-pointer group"
            onClick={() => router.push(`/${role}/topics/${topic.id}`)}
          >
            <CardHeader className="pb-2">
              <CardTitle className="text-lg font-bold group-hover:text-[#594fb6] transition-colors flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Library className="h-5 w-5 text-slate-400" />
                  {topic.name}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-[#594fb6] group-hover:translate-x-1 transition-all" />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="bg-[#594fb6]/10 text-[#594fb6] border-none font-bold">
                  {topic.questions_count} Questions
                </Badge>
                <div className="flex items-center gap-1 text-xs text-slate-400">
                  <BookOpen className="h-3 w-3" />
                  Click to view questions
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredTopics.length === 0 && (
        <div className="text-center py-20 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
          <Library className="h-12 w-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-900">No topics found</h3>
          <p className="text-slate-500">Try a different search query</p>
        </div>
      )}
    </div>
  );
}
