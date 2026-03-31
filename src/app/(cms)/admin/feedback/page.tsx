"use client";

import React, { useEffect, useState } from "react";
import { feedbackApi, type Feedback } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { 
  MessageSquare, 
  CheckCircle, 
  Clock, 
  Inbox,
  Loader2,
  Trash2,
  User
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { formatDistanceToNow } from "date-fns";

export default function AdminFeedbackPage() {
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState<number | null>(null);

  useEffect(() => {
    fetchFeedbacks();
  }, []);

  const fetchFeedbacks = async () => {
    try {
      setIsLoading(true);
      const data = await feedbackApi.getAll();
      // Ensure data is an array
      if (Array.isArray(data)) {
        setFeedbacks(data);
      } else if (data && typeof data === 'object' && 'data' in (data as any) && Array.isArray((data as any).data)) {
        setFeedbacks((data as any).data);
      } else {
        setFeedbacks([]);
      }
    } catch (error) {
      console.error("Error fetching feedback:", error);
      toast.error("Failed to load feedback");
      setFeedbacks([]);
    } finally {
      setIsLoading(false);
    }
  };

  const updateStatus = async (id: number, status: "pending" | "reviewed" | "resolved") => {
    try {
      setIsUpdating(id);
      await feedbackApi.updateStatus(id, status);
      toast.success(`Feedback marked as ${status}`);
      setFeedbacks(feedbacks.map(f => f.id === id ? { ...f, status } : f));
    } catch (error) {
      console.error("Error updating status:", error);
      toast.error("Failed to update status");
    } finally {
      setIsUpdating(null);
    }
  };

  const deleteFeedback = async (id: number) => {
    if (!confirm("Are you sure you want to delete this feedback?")) return;
    try {
      setIsUpdating(id);
      await feedbackApi.delete(id);
      toast.success("Feedback deleted");
      setFeedbacks(feedbacks.filter(f => f.id !== id));
    } catch (error) {
      console.error("Error deleting feedback:", error);
      toast.error("Failed to delete feedback");
    } finally {
      setIsUpdating(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="destructive" className="bg-red-500/10 text-red-500 hover:bg-red-500/20"><Clock className="w-3 h-3 mr-1" />Pending</Badge>;
      case "reviewed":
        return <Badge variant="secondary" className="bg-blue-500/10 text-blue-500 hover:bg-blue-500/20"><EyeIcon className="w-3 h-3 mr-1" />Reviewed</Badge>;
      case "resolved":
        return <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20 hover:bg-green-500/20"><CheckCircle className="w-3 h-3 mr-1" />Resolved</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const pendingCount = feedbacks.filter(f => f.status === "pending").length;
  const resolvedCount = feedbacks.filter(f => f.status === "resolved").length;

  return (
    <div className="flex-1 space-y-6 p-8 pb-10 bg-slate-50/50 dark:bg-[#0a0f1c]">
      <div className="flex flex-col space-y-2 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
            <MessageSquare className="w-8 h-8 text-primary" />
            User Feedback
          </h2>
          <p className="text-muted-foreground mt-2 text-lg">
            Review and manage feedback submitted by students.
          </p>
        </div>
        <Button onClick={fetchFeedbacks} variant="outline" className="w-fit" disabled={isLoading}>
          {isLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Clock className="w-4 h-4 mr-2" />}
          Refresh Inbox
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-3 mb-8">
        <Card className="bg-white/50 dark:bg-slate-950/50 backdrop-blur-xl border-slate-200/50 dark:border-slate-800/50 transition-all duration-300 hover:shadow-lg shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Total Feedback</CardTitle>
            <Inbox className="w-4 h-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{feedbacks.length}</div>
          </CardContent>
        </Card>
        <Card className="bg-white/50 dark:bg-slate-950/50 backdrop-blur-xl border-red-200/50 dark:border-red-900/50 transition-all duration-300 hover:shadow-lg shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Pending Review</CardTitle>
            <Clock className="w-4 h-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tracking-tight text-red-600 dark:text-red-400">{pendingCount}</div>
          </CardContent>
        </Card>
        <Card className="bg-white/50 dark:bg-slate-950/50 backdrop-blur-xl border-green-200/50 dark:border-green-900/50 transition-all duration-300 hover:shadow-lg shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Resolved</CardTitle>
            <CheckCircle className="w-4 h-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tracking-tight text-green-600 dark:text-green-400">{resolvedCount}</div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="all" className="space-y-6">
        <TabsList className="bg-slate-200/50 dark:bg-slate-800/50 border-b border-transparent">
          <TabsTrigger value="all" className="data-[state=active]:bg-white dark:data-[state=active]:bg-slate-950">All Feedback</TabsTrigger>
          <TabsTrigger value="pending" className="data-[state=active]:bg-white dark:data-[state=active]:bg-slate-950">Pending <Badge variant="secondary" className="ml-2 bg-slate-200 dark:bg-slate-800">{pendingCount}</Badge></TabsTrigger>
          <TabsTrigger value="resolved" className="data-[state=active]:bg-white dark:data-[state=active]:bg-slate-950">Resolved</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-0 outline-none">
          <FeedbackList feedbacks={feedbacks} isLoading={isLoading} isUpdating={isUpdating} updateStatus={updateStatus} deleteFeedback={deleteFeedback} />
        </TabsContent>
        <TabsContent value="pending" className="mt-0 outline-none">
          <FeedbackList feedbacks={feedbacks.filter(f => f.status === "pending")} isLoading={isLoading} isUpdating={isUpdating} updateStatus={updateStatus} deleteFeedback={deleteFeedback} />
        </TabsContent>
        <TabsContent value="resolved" className="mt-0 outline-none">
          <FeedbackList feedbacks={feedbacks.filter(f => f.status === "resolved")} isLoading={isLoading} isUpdating={isUpdating} updateStatus={updateStatus} deleteFeedback={deleteFeedback} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function EyeIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function FeedbackList({ 
  feedbacks, 
  isLoading, 
  isUpdating, 
  updateStatus, 
  deleteFeedback 
}: { 
  feedbacks: Feedback[], 
  isLoading: boolean, 
  isUpdating: number | null, 
  updateStatus: (id: number, status: "pending" | "reviewed" | "resolved") => void,
  deleteFeedback: (id: number) => void
}) {
  
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="destructive" className="bg-red-500/10 text-red-500 hover:bg-red-500/20"><Clock className="w-3 h-3 mr-1" />Pending</Badge>;
      case "reviewed":
        return <Badge variant="secondary" className="bg-blue-500/10 text-blue-500 hover:bg-blue-500/20"><EyeIcon className="w-3 h-3 mr-1" />Reviewed</Badge>;
      case "resolved":
        return <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20 hover:bg-green-500/20"><CheckCircle className="w-3 h-3 mr-1" />Resolved</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
      </div>
    );
  }

  if (feedbacks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-900/20">
        <MessageSquare className="w-12 h-12 text-slate-300 dark:text-slate-600 mb-4" />
        <h3 className="text-lg font-medium text-slate-900 dark:text-slate-200">No feedback found</h3>
        <p className="text-slate-500 text-sm mt-1">There are no feedback messages in this category yet.</p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3">
      {feedbacks.map((item) => (
        <Card key={item.id} className="group relative overflow-hidden bg-white/70 dark:bg-slate-950/70 backdrop-blur-lg hover:shadow-xl transition-all duration-500 ease-out border-slate-200/60 dark:border-slate-800/60 hover:-translate-y-1">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-slate-300 dark:via-slate-700 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
          
          <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800/50">
            <div className="flex justify-between items-start gap-4">
              <div className="space-y-1">
                <CardTitle className="text-base font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                  {item.subject || "No Subject"}
                </CardTitle>
                <CardDescription className="flex items-center text-xs">
                  <User className="w-3 h-3 mr-1" /> 
                  User #{item.user_id}
                  <span className="mx-2">•</span>
                  {item.created_at ? formatDistanceToNow(new Date(item.created_at), { addSuffix: true }) : "Unknown date"}
                </CardDescription>
              </div>
              {getStatusBadge(item.status)}
            </div>
          </CardHeader>
          
          <CardContent className="py-4">
            <p className="text-sm text-slate-600 dark:text-slate-400 whitespace-pre-wrap leading-relaxed line-clamp-4 group-hover:line-clamp-none transition-all duration-300">
              {item.message}
            </p>
          </CardContent>
          
          <CardFooter className="pt-3 pb-3 bg-slate-50/50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-800/50 flex flex-wrap gap-2 justify-end">
            {item.status === 'pending' && (
              <Button 
                size="sm" 
                variant="outline" 
                className="h-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50 border-blue-200 mt-2"
                onClick={() => updateStatus(item.id, 'reviewed')}
                disabled={isUpdating === item.id}
              >
                {isUpdating === item.id ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <EyeIcon className="w-3 h-3 mr-1" />}
                Mark Reviewed
              </Button>
            )}
            
            {item.status !== 'resolved' && (
              <Button 
                size="sm" 
                className="h-8 bg-green-500 hover:bg-green-600 text-white mt-2"
                onClick={() => updateStatus(item.id, 'resolved')}
                disabled={isUpdating === item.id}
              >
                {isUpdating === item.id ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <CheckCircle className="w-3 h-3 mr-1" />}
                Resolve
              </Button>
            )}

            <Button 
              size="sm" 
              variant="ghost" 
              className="h-8 text-red-500 hover:text-red-600 hover:bg-red-50 ml-auto mt-2"
              onClick={() => deleteFeedback(item.id)}
              disabled={isUpdating === item.id}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}
