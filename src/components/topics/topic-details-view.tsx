"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { topicApi, questionApi, categoryApi, type Topic } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { 
  ArrowLeft, 
  Loader2, 
  BookOpen, 
  FileText, 
  Tag,
  List,
  Grid,
  Clock,
  Award,
  CheckCircle,
  AlertCircle,
  XCircle,
  Plus,
} from "lucide-react";

interface TopicQuestion {
  question_id: number;
  question_text: string;
  question_type: string;
  difficulty_level: string;
  points: number;
  exam_title?: string;
  exam_id?: number;
  exam_duration?: number;
  exam_category?: string;
  status?: string;
  explanation?: string;
}

interface TopicDetailsViewProps {
  role: "admin" | "teacher" | "encoder";
}

export function TopicDetailsView({ role }: TopicDetailsViewProps) {
  const params = useParams();
  const router = useRouter();
  const topicId = params?.id ? Number(params.id) : null;
  
  const [loading, setLoading] = useState(true);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [questions, setQuestions] = useState<TopicQuestion[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');

  useEffect(() => {
    if (topicId) {
      fetchTopicData();
    }
  }, [topicId]);

  const fetchTopicData = async () => {
    try {
      setLoading(true);
      setError(null);

      const topicData = await topicApi.getById(topicId!);
      setTopic(topicData);

      const categoriesData = await categoryApi.getAll();
      setCategories(categoriesData || []);

      try {
        const questionsData = await topicApi.getQuestionsPublic(topicId!);
        const questionsList = Array.isArray(questionsData) ? questionsData : (questionsData as any)?.data || [];
        
        const formattedQuestions: TopicQuestion[] = questionsList.map((q: any) => ({
          question_id: q.id || q.question_id,
          question_text: q.question_text,
          question_type: q.question_type || 'multiple_choice',
          difficulty_level: q.difficulty_level || q.difficulty || 'medium',
          points: q.points || 1,
          exam_title: q.exam?.exam_title || q.exam_title,
          exam_id: q.exam?.id || q.exam_id,
          exam_duration: q.exam?.total_time,
          exam_category: q.exam?.category?.name || q.exam?.category?.category_name,
          status: q.status || (q.approved ? 'approved' : 'pending'),
          explanation: q.explanation,
        }));
        
        setQuestions(formattedQuestions);
      } catch (qErr) {
        console.error("Failed to fetch questions:", qErr);
        setQuestions([]);
      }

    } catch (err: any) {
      console.error('[TopicDetailsView] Error fetching topic data:', err);
      
      // Provide specific error messages based on status code
      if (err.status === 401) {
        setError('Authentication required. Please log in again.');
      } else if (err.status === 403) {
        setError('Access denied. You don\'t have permission to view this topic.');
      } else if (err.status === 404) {
        setError('Topic not found. It may have been deleted or doesn\'t exist.');
      } else if (err.status >= 500) {
        setError('Server error. Please try again later.');
      } else if (err.name === 'TypeError' && err.message.includes('fetch')) {
        setError('Network error. Please check your connection and try again.');
      } else {
        setError(err.message || "Failed to load topic details");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateExam = async () => {
    try {
      setGenerating(true);
      const categoryId = topic?.category_id || (questions.length > 0 ? 1 : 1);
      
      const response = await topicApi.createExamFromTopic({
        topic_id: topicId!,
        category_id: categoryId,
        limit: questions.length
      });
      
      toast.success("Exam generated successfully!");
      if (response.exam?.id) {
        router.push(`/${role}/exams/${response.exam.id}/questions`);
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to generate exam");
    } finally {
      setGenerating(false);
    }
  };

  const getStatusIcon = (status?: string) => {
    switch (status) {
      case 'approved': return <CheckCircle className="h-3 w-3 text-green-500" />;
      case 'pending': return <AlertCircle className="h-3 w-3 text-yellow-500" />;
      case 'rejected': return <XCircle className="h-3 w-3 text-red-500" />;
      default: return null;
    }
  };

  const getDifficultyColor = (diff: string) => {
    const colors: Record<string, string> = {
      easy: 'bg-green-100 text-green-700',
      medium: 'bg-yellow-100 text-yellow-700',
      hard: 'bg-red-100 text-red-700',
      beginner: 'bg-green-100 text-green-700',
      intermediate: 'bg-yellow-100 text-yellow-700',
      advanced: 'bg-red-100 text-red-700',
    };
    return colors[diff] || colors.medium;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-[#594fb6]" />
          <p className="text-slate-500">Loading topic details...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <Button variant="outline" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Go Back
        </Button>
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-6">
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
                <AlertCircle className="h-6 w-6 text-red-500" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-red-900 mb-1">Error Loading Topic</h3>
                <p className="text-red-600">{error}</p>
              </div>
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  onClick={fetchTopicData}
                  className="bg-white hover:bg-red-50"
                >
                  <Loader2 className="h-4 w-4 mr-2" />
                  Try Again
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={() => router.back()}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {topic?.topic_name || topic?.name || `Topic #${topicId}`}
            </h1>
            <p className="text-slate-500">
              {questions.length} questions found
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <Button 
            className="bg-[#594fb6] hover:bg-[#4a42a0] text-white shadow-md transition-all hover:scale-105 active:scale-95"
            onClick={handleGenerateExam}
            disabled={generating || questions.length === 0}
          >
            {generating ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Generating...</>
            ) : (
              <><Plus className="h-4 w-4 mr-2" />Generate Exam</>
            )}
          </Button>

          <div className="flex items-center gap-1 border border-slate-200 rounded-lg p-1 bg-white">
            <Button variant={viewMode === 'list' ? 'default' : 'ghost'} size="sm" onClick={() => setViewMode('list')} className={viewMode === 'list' ? 'bg-[#594fb6]' : ''}>
              <List className="h-4 w-4" />
            </Button>
            <Button variant={viewMode === 'grid' ? 'default' : 'ghost'} size="sm" onClick={() => setViewMode('grid')} className={viewMode === 'grid' ? 'bg-[#594fb6]' : ''}>
              <Grid className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 flex flex-col items-center justify-center text-center">
            <div className="text-xs text-slate-500 mb-1">Questions</div>
            <div className="text-2xl font-bold text-slate-900">{questions.length}</div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 flex flex-col items-center justify-center text-center">
            <div className="text-xs text-slate-500 mb-1">Approved</div>
            <div className="text-2xl font-bold text-green-600">{questions.filter(q => q.status === 'approved').length}</div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 flex flex-col items-center justify-center text-center">
            <div className="text-xs text-slate-500 mb-1">Points</div>
            <div className="text-2xl font-bold text-blue-600">{questions.reduce((sum, q) => sum + q.points, 0)}</div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 flex flex-col items-center justify-center text-center">
            <div className="text-xs text-slate-500 mb-1">Category</div>
            <div className="text-sm font-semibold truncate w-full">
              {categories.find(c => c.id === topic?.category_id)?.category_name || 'N/A'}
            </div>
          </CardContent>
        </Card>
      </div>

      {viewMode === 'list' ? (
        <Card className="border-0 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="text-left p-4 font-semibold">Question</th>
                  <th className="text-left p-4 font-semibold">Type</th>
                  <th className="text-left p-4 font-semibold">Difficulty</th>
                  <th className="text-right p-4 font-semibold">Points</th>
                  <th className="text-left p-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {questions.map((q, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                    <td className="p-4 font-medium text-slate-900 max-w-md">
                      <div className="line-clamp-2" title={q.question_text}>{q.question_text}</div>
                    </td>
                    <td className="p-4">
                      <Badge variant="outline" className="capitalize">{q.question_type.replace('_', ' ')}</Badge>
                    </td>
                    <td className="p-4">
                      <Badge className={getDifficultyColor(q.difficulty_level)}>{q.difficulty_level}</Badge>
                    </td>
                    <td className="p-4 text-right font-medium">{q.points}</td>
                    <td className="p-4">
                      <div className="flex items-center gap-1.5">
                        {getStatusIcon(q.status)}
                        <span className="capitalize text-xs font-medium">{q.status}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {questions.map((q, idx) => (
            <Card key={idx} className="border-0 shadow-sm hover:shadow-md transition-shadow">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between">
                  <Badge variant="outline" className="capitalize">{q.question_type.replace('_', ' ')}</Badge>
                  <div className="flex items-center gap-1">
                    {getStatusIcon(q.status)}
                  </div>
                </div>
                <p className="text-sm font-medium text-slate-900 line-clamp-3 h-15">
                  {q.question_text}
                </p>
                <div className="flex items-center justify-between pt-2 border-t border-slate-50">
                  <Badge className={getDifficultyColor(q.difficulty_level)}>{q.difficulty_level}</Badge>
                  <span className="text-xs font-bold text-slate-500">{q.points} pts</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
