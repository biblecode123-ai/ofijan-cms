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
  User,
  Star,
  AlertTriangle,
  Bug,
  Lightbulb,
  ThumbsUp,
  HelpCircle,
  FileText,
  Eye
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
      if (Array.isArray(data)) {
        setFeedbacks(data);
      } else if (data && typeof data === 'object' && 'data' in (data as any) && Array.isArray((data as any).data)) {
        setFeedbacks((data as any).data);
      } else {
        setFeedbacks([]);
      }
    } catch (error) {
      console.error("Error fetching feedback:", error);
      toast.error((error as Error)?.message || "Failed to load feedback");
      setFeedbacks([]);
    } finally {
      setIsLoading(false);
    }
  };

  const updateStatus = async (id: number, status: "pending" | "in_progress" | "resolved" | "rejected") => {
    try {
      setIsUpdating(id);
      await feedbackApi.updateStatus(id, status);
      toast.success(`Feedback marked as ${status.replace('_', ' ')}`);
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

  const getFeedbackTypeIcon = (type: string) => {
    switch (type) {
      case "bug_report": return <Bug className="w-3.5 h-3.5" />;
      case "suggestion": return <Lightbulb className="w-3.5 h-3.5" />;
      case "complaint": return <AlertTriangle className="w-3.5 h-3.5" />;
      case "compliment": return <ThumbsUp className="w-3.5 h-3.5" />;
      default: return <HelpCircle className="w-3.5 h-3.5" />;
    }
  };

  const getFeedbackTypeBadge = (type: string) => {
    const styles: Record<string, string> = {
      bug_report: "bg-red-50 text-red-600 border-red-200",
      suggestion: "bg-blue-50 text-blue-600 border-blue-200",
      complaint: "bg-orange-50 text-orange-600 border-orange-200",
      compliment: "bg-green-50 text-green-600 border-green-200",
      general: "bg-slate-50 text-slate-600 border-slate-200",
    };
    return (
      <Badge variant="outline" className={`${styles[type] || styles.general} text-[10px] uppercase font-bold tracking-wide`}>
        {getFeedbackTypeIcon(type)}
        <span className="ml-1">{(type || "general").replace('_', ' ')}</span>
      </Badge>
    );
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge className="bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-200"><Clock className="w-3 h-3 mr-1" />Pending</Badge>;
      case "in_progress":
        return <Badge className="bg-blue-100 text-blue-700 border-blue-200 hover:bg-blue-200"><Eye className="w-3 h-3 mr-1" />In Progress</Badge>;
      case "resolved":
        return <Badge className="bg-green-100 text-green-700 border-green-200 hover:bg-green-200"><CheckCircle className="w-3 h-3 mr-1" />Resolved</Badge>;
      case "rejected":
        return <Badge className="bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200">Rejected</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const getSeverityBadge = (severity?: string) => {
    if (!severity) return null;
    const styles: Record<string, string> = {
      low: "bg-slate-100 text-slate-600",
      medium: "bg-yellow-100 text-yellow-700",
      high: "bg-orange-100 text-orange-700",
      critical: "bg-red-100 text-red-700",
    };
    return (
      <Badge className={`${styles[severity] || styles.low} text-[10px] uppercase font-bold`}>
        {severity}
      </Badge>
    );
  };

  const renderStars = (rating?: number) => {
    if (!rating) return <span className="text-xs text-slate-400 italic">No rating</span>;
    return (
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`w-3.5 h-3.5 ${star <= rating ? "fill-amber-400 text-amber-400" : "text-slate-200"}`}
          />
        ))}
        <span className="text-xs text-slate-500 ml-1">({rating}/5)</span>
      </div>
    );
  };

  const pendingCount = feedbacks.filter(f => f.status === "pending").length;
  const resolvedCount = feedbacks.filter(f => f.status === "resolved").length;
  const avgRating = feedbacks.filter(f => f.rating).length > 0
    ? (feedbacks.reduce((sum, f) => sum + (f.rating || 0), 0) / feedbacks.filter(f => f.rating).length).toFixed(1)
    : "N/A";

  return (
    <div className="flex-1 space-y-6 p-8 pb-10 bg-slate-50/50 dark:bg-[#0a0f1c]">
      <div className="flex flex-col space-y-2 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
            <MessageSquare className="w-8 h-8 text-primary" />
            Exam Feedback & Ratings
          </h2>
          <p className="text-muted-foreground mt-2 text-lg">
            Review ratings and feedback submitted by students after taking exams.
          </p>
        </div>
        <Button onClick={fetchFeedbacks} variant="outline" className="w-fit" disabled={isLoading}>
          {isLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Clock className="w-4 h-4 mr-2" />}
          Refresh
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-4 mb-8">
        <Card className="bg-white/50 dark:bg-slate-950/50 backdrop-blur-xl border-slate-200/50 dark:border-slate-800/50 transition-all duration-300 hover:shadow-lg shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Total Feedback</CardTitle>
            <Inbox className="w-4 h-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{feedbacks.length}</div>
          </CardContent>
        </Card>
        <Card className="bg-white/50 dark:bg-slate-950/50 backdrop-blur-xl border-amber-200/50 dark:border-amber-900/50 transition-all duration-300 hover:shadow-lg shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Pending Review</CardTitle>
            <Clock className="w-4 h-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tracking-tight text-amber-600 dark:text-amber-400">{pendingCount}</div>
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
        <Card className="bg-white/50 dark:bg-slate-950/50 backdrop-blur-xl border-amber-200/50 dark:border-amber-900/50 transition-all duration-300 hover:shadow-lg shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Avg Rating</CardTitle>
            <Star className="w-4 h-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tracking-tight text-amber-600 dark:text-amber-400">{avgRating}</div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="all" className="space-y-6">
        <TabsList className="bg-slate-200/50 dark:bg-slate-800/50 border-b border-transparent">
          <TabsTrigger value="all" className="data-[state=active]:bg-white dark:data-[state=active]:bg-slate-950">All Feedback</TabsTrigger>
          <TabsTrigger value="pending" className="data-[state=active]:bg-white dark:data-[state=active]:bg-slate-950">
            Pending <Badge variant="secondary" className="ml-2 bg-amber-100 text-amber-700">{pendingCount}</Badge>
          </TabsTrigger>
          <TabsTrigger value="resolved" className="data-[state=active]:bg-white dark:data-[state=active]:bg-slate-950">Resolved</TabsTrigger>
          <TabsTrigger value="critical" className="data-[state=active]:bg-white dark:data-[state=active]:bg-slate-950">Critical</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-0 outline-none">
          <FeedbackList feedbacks={feedbacks} isLoading={isLoading} isUpdating={isUpdating} updateStatus={updateStatus} deleteFeedback={deleteFeedback} getFeedbackTypeBadge={getFeedbackTypeBadge} getStatusBadge={getStatusBadge} getSeverityBadge={getSeverityBadge} renderStars={renderStars} />
        </TabsContent>
        <TabsContent value="pending" className="mt-0 outline-none">
          <FeedbackList feedbacks={feedbacks.filter(f => f.status === "pending")} isLoading={isLoading} isUpdating={isUpdating} updateStatus={updateStatus} deleteFeedback={deleteFeedback} getFeedbackTypeBadge={getFeedbackTypeBadge} getStatusBadge={getStatusBadge} getSeverityBadge={getSeverityBadge} renderStars={renderStars} />
        </TabsContent>
        <TabsContent value="resolved" className="mt-0 outline-none">
          <FeedbackList feedbacks={feedbacks.filter(f => f.status === "resolved")} isLoading={isLoading} isUpdating={isUpdating} updateStatus={updateStatus} deleteFeedback={deleteFeedback} getFeedbackTypeBadge={getFeedbackTypeBadge} getStatusBadge={getStatusBadge} getSeverityBadge={getSeverityBadge} renderStars={renderStars} />
        </TabsContent>
        <TabsContent value="critical" className="mt-0 outline-none">
          <FeedbackList feedbacks={feedbacks.filter(f => f.severity === "critical" || f.severity === "high")} isLoading={isLoading} isUpdating={isUpdating} updateStatus={updateStatus} deleteFeedback={deleteFeedback} getFeedbackTypeBadge={getFeedbackTypeBadge} getStatusBadge={getStatusBadge} getSeverityBadge={getSeverityBadge} renderStars={renderStars} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function FeedbackList({ 
  feedbacks, 
  isLoading, 
  isUpdating, 
  updateStatus, 
  deleteFeedback,
  getFeedbackTypeBadge,
  getStatusBadge,
  getSeverityBadge,
  renderStars
}: { 
  feedbacks: Feedback[];
  isLoading: boolean;
  isUpdating: number | null;
  updateStatus: (id: number, status: "pending" | "in_progress" | "resolved" | "rejected") => void;
  deleteFeedback: (id: number) => void;
  getFeedbackTypeBadge: (type: string) => React.ReactNode;
  getStatusBadge: (status: string) => React.ReactNode;
  getSeverityBadge: (severity?: string) => React.ReactNode;
  renderStars: (rating?: number) => React.ReactNode;
}) {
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
        <p className="text-slate-500 text-sm mt-1">There are no feedback entries in this category yet.</p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {feedbacks.map((item) => (
        <Card key={item.id} className="group relative overflow-hidden bg-white/70 dark:bg-slate-950/70 backdrop-blur-lg hover:shadow-xl transition-all duration-500 ease-out border-slate-200/60 dark:border-slate-800/60 hover:-translate-y-1">
          <div className={`absolute inset-x-0 top-0 h-1 ${
            item.severity === 'critical' ? 'bg-red-500' :
            item.severity === 'high' ? 'bg-orange-500' :
            item.is_positive ? 'bg-green-500' :
            'bg-gradient-to-r from-transparent via-slate-300 dark:via-slate-700 to-transparent'
          } opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />
          
          <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800/50">
            <div className="flex justify-between items-start gap-2">
              <div className="space-y-1.5 flex-1 min-w-0">
                <CardTitle className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                  {item.title || "No Title"}
                </CardTitle>
                <div className="flex items-center flex-wrap gap-1.5">
                  {getFeedbackTypeBadge(item.feedback_type)}
                  {getSeverityBadge(item.severity)}
                </div>
                <CardDescription className="flex items-center text-xs">
                  <User className="w-3 h-3 mr-1" /> 
                  {item.user?.name || `User #${item.user_id}`}
                  {item.exam && (
                    <>
                      <span className="mx-1.5">•</span>
                      <FileText className="w-3 h-3 mr-1" />
                      <span className="truncate max-w-[120px]">{item.exam.exam_title}</span>
                    </>
                  )}
                </CardDescription>
              </div>
              {getStatusBadge(item.status)}
            </div>
          </CardHeader>
          
          <CardContent className="py-3 space-y-3">
            <div>{renderStars(item.rating)}</div>
            {item.description && (
              <p className="text-sm text-slate-600 dark:text-slate-400 whitespace-pre-wrap leading-relaxed line-clamp-3 group-hover:line-clamp-none transition-all duration-300">
                {item.description}
              </p>
            )}
            <p className="text-[10px] text-slate-400">
              {item.created_at ? formatDistanceToNow(new Date(item.created_at), { addSuffix: true }) : "Unknown date"}
            </p>
          </CardContent>
          
          <CardFooter className="pt-3 pb-3 bg-slate-50/50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-800/50 flex flex-wrap gap-1.5 justify-end">
            {item.status === 'pending' && (
              <Button 
                size="sm" 
                variant="outline" 
                className="h-7 text-[11px] text-blue-600 hover:text-blue-700 hover:bg-blue-50 border-blue-200"
                onClick={() => updateStatus(item.id, 'in_progress')}
                disabled={isUpdating === item.id}
              >
                {isUpdating === item.id ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Eye className="w-3 h-3 mr-1" />}
                Review
              </Button>
            )}
            
            {(item.status === 'pending' || item.status === 'in_progress') && (
              <Button 
                size="sm" 
                className="h-7 text-[11px] bg-green-500 hover:bg-green-600 text-white"
                onClick={() => updateStatus(item.id, 'resolved')}
                disabled={isUpdating === item.id}
              >
                {isUpdating === item.id ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <CheckCircle className="w-3 h-3 mr-1" />}
                Resolve
              </Button>
            )}

            {item.status !== 'rejected' && (
              <Button 
                size="sm" 
                variant="outline"
                className="h-7 text-[11px] text-slate-500 hover:text-slate-700 hover:bg-slate-100"
                onClick={() => updateStatus(item.id, 'rejected')}
                disabled={isUpdating === item.id}
              >
                Reject
              </Button>
            )}

            <Button 
              size="sm" 
              variant="ghost" 
              className="h-7 text-red-500 hover:text-red-600 hover:bg-red-50"
              onClick={() => deleteFeedback(item.id)}
              disabled={isUpdating === item.id}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}
